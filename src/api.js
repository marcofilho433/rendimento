import { tankCapacity } from './tank.js';
const DAY=86400000;
const fields={Trip:['id','device','driver','start','stop','distance'],FuelAndEnergyUsed:['id','device','dateTime','totalFuelUsed','totalIdlingFuelUsedL','totalEnergyUsedKwh','totalIdlingEnergyUsedKwh']};
function call(api,method,params) { return new Promise((resolve,reject)=>api.call(method,params,resolve,reject)); }
function multi(api,calls) { return new Promise((resolve,reject)=>api.multiCall(calls,resolve,reject)); }
export async function dimensions(api,pageState) {
  const groups=pageState?.getGroupFilter?.()||[];
  const ids=groups.map(g=>typeof g==='string'?g:g?.id).filter(Boolean);
  const r=await multi(api,[['Get',{typeName:'Group',resultsLimit:5000}],
    ['Get',{typeName:'Device',search:ids.length?{groups:ids.map(id=>({id}))}:{},resultsLimit:5000}],
    ['Get',{typeName:'User',resultsLimit:5000}]]);
  return {groups:r[0]||[],devices:r[1]||[],users:r[2]||[],limited:r.some(x=>x.length>=5000)};
}
export function groupDevices(api,ids) { return call(api,'Get',{typeName:'Device',search:{groups:ids.map(id=>({id}))},resultsLimit:5000}); }
export async function loadRecords(api,window,devices,onProgress,cancelled) {
  const trips=new Map(),fuel=new Map(),levels={},levelErrors=[];
  async function readChunk(start,end,device) {
    if (cancelled()) throw Error('Consulta cancelada.');
    const search={fromDate:new Date(start).toISOString(),toDate:new Date(end-1).toISOString()};
    let result;
    if (device) {
      result=[await call(api,'Get',{typeName:'StatusData',search:{...search,deviceSearch:{id:device},diagnosticSearch:{id:'DiagnosticFuelLevelId'}},propertySelector:{fields:['dateTime','data','device']},resultsLimit:5000})];
    } else {
      result=await multi(api,[['Get',{typeName:'Trip',search:{...search,includeOverlappedTrips:true},propertySelector:{fields:fields.Trip},resultsLimit:5000}],
        ['Get',{typeName:'FuelAndEnergyUsed',search,propertySelector:{fields:fields.FuelAndEnergyUsed},resultsLimit:5000}]]);
    }
    if (result.some(x=>x.length>=5000)) {
      if (end-start<=3600000) throw Error('O limite da API foi atingido. Reduza o período.');
      const mid=Math.floor((start+end)/2);
      return [...await readChunk(start,mid,device),...await readChunk(mid,end,device)];
    }
    if (device) return result[0];
    for (const r of result[0]) if (r.id) trips.set(r.id,r);
    for (const r of result[1]) if (r.id) fuel.set(r.id,r);
    return [];
  }
  for (let start=window.start;start<window.end;start+=7*DAY) {
    await readChunk(start,Math.min(window.end,start+7*DAY));
    onProgress(Math.min(80,Math.round((Math.min(window.end,start+7*DAY)-window.start)/(window.end-window.start)*80)));
  }
  const candidates=devices.filter(d=>tankCapacity(d));
  for (let i=0;i<candidates.length;i++) {
    const device=candidates[i];
    try {
      let records=[];
      // A margem permite interpolar limites de viagens próximas ao início e ao fim.
      for (let start=window.start-600000;start<window.end+600000;start+=7*DAY) {
        records.push(...await readChunk(start,Math.min(window.end+600000,start+7*DAY),device.id));
      }
      levels[device.id]=records;
    } catch (e) {
      if (cancelled()) throw e;
      levelErrors.push(device.id);
    }
    onProgress(80+Math.round((i+1)/candidates.length*20));
  }
  return {trips:[...trips.values()],fuel:[...fuel.values()],levels,levelErrors};
}
