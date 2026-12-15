const DAY=86400000;
export function energyTotals(rows) {
  const s={km:0,kwh:0,trips:rows.length,idleKwh:0,idleTotal:0,idleCount:0};
  for (const r of rows) {
    s.km+=r.km;s.kwh+=r.kwh;
    if (Number.isFinite(r.idleKwh)) {s.idleKwh+=r.idleKwh;s.idleTotal+=r.kwh;s.idleCount++;}
  }
  return {...s,kwhPerKm:s.km>0?s.kwh/s.km:null,kmPerKwh:s.kwh>0?s.km/s.kwh:null};
}
export function groupEnergy(rows,keys) {
  const map=new Map();
  for (const r of rows) {
    const key=JSON.stringify(keys.map(k=>r[k]));
    if(!map.has(key))map.set(key,[]);
    map.get(key).push(r);
  }
  return [...map.values()].map(a=>({...Object.fromEntries(keys.map(k=>[k,a[0][k]])),...energyTotals(a)}));
}
export function chargeSummary(events) {
  const known=events.filter(e=>Number.isFinite(e.energyConsumedKwh)&&e.energyConsumedKwh>0);
  return {count:events.length,known:known.length,kwh:known.length?known.reduce((n,e)=>n+e.energyConsumedKwh,0):null,
    estimated:known.filter(e=>e.chargeIsEstimated===true).length};
}
function call(api,params) {return new Promise((resolve,reject)=>api.call('Get',params,resolve,reject));}
export async function loadElectricExtras(api,window,cancelled) {
  const errors=[],charges=new Map();let statuses=[];
  async function chunk(start,end) {
    if(cancelled())throw Error('Consulta cancelada.');
    const result=await call(api,{typeName:'ChargeEvent',search:{fromDate:new Date(start).toISOString(),toDate:new Date(end-1).toISOString()},
      propertySelector:{fields:['id','device','startTime','duration','energyConsumedKwh','chargeIsEstimated','chargeType','startStateOfCharge','endStateOfCharge']},resultsLimit:5000});
    if(result.length>=5000){
      if(end-start<=3600000)throw Error('Limite de recargas atingido.');
      const mid=Math.floor((start+end)/2);await chunk(start,mid);await chunk(mid,end);return;
    }
    for(const r of result)if(r.id)charges.set(r.id,r);
  }
  const chargeTask=(async()=>{try{for(let t=window.start;t<window.end;t+=7*DAY)await chunk(t,Math.min(window.end,t+7*DAY));}
    catch(e){errors.push('Recargas');charges.clear();}})();
  const statusTask=(async()=>{try{if(cancelled())return;statuses=await call(api,{typeName:'EVStatusInfo',resultsLimit:5000});
    if(statuses.length>=5000)errors.push('Estado da bateria');}catch(e){errors.push('Estado da bateria');}})();
  await Promise.all([chargeTask,statusTask]);
  return {charges:[...charges.values()],statuses,errors};
}
export function batteryRows(statuses) {
  return statuses.flatMap(s=>{
    const readings=(s.statusData||[]).filter(r=>r.diagnostic?.id==='DiagnosticStateOfChargeId'&&Number.isFinite(r.data)&&r.data>=0&&r.data<=100&&Number.isFinite(Date.parse(r.dateTime)));
    const soc=readings.sort((a,b)=>Date.parse(b.dateTime)-Date.parse(a.dateTime))[0];
    const range=Number.isFinite(s.realTimeRangeRemainingMeanKm)&&s.realTimeRangeRemainingMeanKm>=0?s.realTimeRangeRemainingMeanKm:null;
    if(!soc&&range===null)return [];
    return [{deviceId:s.device?.id,soc:soc?.data??null,socTime:soc?.dateTime,range,rangeTime:s.dateTime}];
  });
}
