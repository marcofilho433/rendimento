import { estimateTripFuel, prepareLevels, tankCapacity } from './tank.js';
export const TIME_ZONE = 'America/Sao_Paulo';
const dateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
export function localDay(value) {
  const p = Object.fromEntries(dateFormatter.formatToParts(new Date(value)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day;
}
export function dateInput(d) { return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
export function dateWindow(from, to) {
  const start = Date.parse(from + 'T00:00:00-03:00'), end = Date.parse(to + 'T00:00:00-03:00') + 86400000;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end-start > 93*86400000) throw Error('Selecione um período válido de até 93 dias.');
  return { start, end };
}
const id = ref => typeof ref === 'object' ? ref?.id || '' : ref || '';
export function matchRecords(trips, fuel, window, devices = [], levels = {}, includeEstimates = true) {
  const index = new Map(), used = new Set(), rows = [], energyRows = [], seen = new Set();
  const capacities = new Map(devices.map(d => [d.id, tankCapacity(d)]));
  const points = Object.fromEntries(Object.entries(levels).map(([k,v]) => [k,prepareLevels(v)]));
  fuel.forEach((r,i) => {
    const time = Date.parse(r.dateTime);
    if (!Number.isFinite(time)) return;
    const k = id(r.device) + '|' + Math.floor(time/1000);
    if (!index.has(k)) index.set(k,[]);
    index.get(k).push({ record:r,time,i });
  });
  const quality = { trips:0, measured:0, estimated:0, noDistance:0, noFuel:0, unmatched:0, electricOnly:0 };
  for (const trip of [...trips].sort((a,b) => Date.parse(a.stop)-Date.parse(b.stop))) {
    const time = Date.parse(trip.stop), deviceId = id(trip.device);
    if (!Number.isFinite(time) || time < window.start || time >= window.end || (trip.id && seen.has(trip.id))) continue;
    if (trip.id) seen.add(trip.id);
    quality.trips++;
    if (!Number.isFinite(trip.distance) || trip.distance <= 0) { quality.noDistance++; continue; }
    let best, delta = 1001;
    for (let sec=Math.floor(time/1000)-1;sec<=Math.floor(time/1000)+1;sec++) {
      for (const c of index.get(deviceId+'|'+sec) || []) {
        const diff=Math.abs(c.time-time);
        if (!used.has(c.i) && diff<delta) { best=c; delta=diff; }
      }
    }
    if (best && delta<=1000) used.add(best.i); else best=null;
    const energy = best?.record.totalEnergyUsedKwh, idleEnergy = best?.record.totalIdlingEnergyUsedKwh;
    const hasEnergy = Number.isFinite(energy) && energy>0;
    if (hasEnergy) energyRows.push({tripId:trip.id, deviceId, driverId:id(trip.driver)||'unknown', day:localDay(time), stop:trip.stop, km:trip.distance, kwh:energy, idleKwh:Number.isFinite(idleEnergy)&&idleEnergy>=0&&idleEnergy<=energy?idleEnergy:null});
    const levelEstimate = capacities.get(deviceId) && points[deviceId] ? estimateTripFuel(points[deviceId], capacities.get(deviceId), Date.parse(trip.start), time) : null;
    let liters=best?.record.totalFuelUsed, source='measured', idle=best?.record.totalIdlingFuelUsedL;
    if (!Number.isFinite(liters) || liters<=0) {
      const estimate = includeEstimates ? levelEstimate : null;
      if (!estimate) { if (hasEnergy) quality.electricOnly++; else if (best) quality.noFuel++; else quality.unmatched++; continue; }
      liters=estimate.liters; source='estimated'; idle=null;
    }
    quality[source]++;
    rows.push({ tripId:trip.id, start:trip.start, stop:trip.stop, startPercent:levelEstimate?.startPercent ?? null, endPercent:levelEstimate?.endPercent ?? null, deviceId, driverId:id(trip.driver)||'unknown', day:localDay(time), km:trip.distance, liters, source,
      idle:Number.isFinite(idle) && idle>=0 && idle<=liters ? idle : null });
  }
  return { rows, energyRows, quality };
}
export function totals(rows) {
  const s={km:0,liters:0,trips:rows.length,idle:0,idleFuel:0,idleCount:0,estimated:0};
  for (const r of rows) {
    s.km+=r.km; s.liters+=r.liters;
    if (r.source==='estimated') s.estimated++;
    if (r.idle!==null && r.idle!==undefined) { s.idle+=r.idle; s.idleFuel+=r.liters; s.idleCount++; }
  }
  return {...s,efficiency:s.liters?s.km/s.liters:null};
}
export function groupRows(rows, keys) {
  const groups=new Map();
  for (const r of rows) {
    const k=JSON.stringify(keys.map(key=>r[key]));
    if (!groups.has(k)) groups.set(k,[]);
    groups.get(k).push(r);
  }
  return [...groups.values()].map(items=>({...Object.fromEntries(keys.map(k=>[k,items[0][k]])),...totals(items)}));
}
export function getRisk(km,liters,trips,average) {
  if (!Number.isFinite(km)||!Number.isFinite(liters)||liters<=0||trips<3||!Number.isFinite(average)||average<=0) return 'unknown';
  const ratio=km/liters/average;
  return ratio<0.8?'high':ratio<1?'medium':'low';
}
