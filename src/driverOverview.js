// Uma viagem híbrida conta uma vez no total de viagens e na distância.
export function driverOverview(fuelRows,energyRows) {
  const groups=new Map();
  function get(r) {
    if(!groups.has(r.driverId))groups.set(r.driverId,{driverId:r.driverId,fuelKm:0,liters:0,fuelTrips:0,estimated:0,electricKm:0,kwh:0,electricTrips:0,unique:new Map()});
    const g=groups.get(r.driverId);
    if(r.tripId)g.unique.set(r.tripId,r.km);
    return g;
  }
  for(const r of fuelRows){const g=get(r);g.fuelKm+=r.km;g.liters+=r.liters;g.fuelTrips++;if(r.source==='estimated')g.estimated++;}
  for(const r of energyRows){const g=get(r);g.electricKm+=r.km;g.kwh+=r.kwh;g.electricTrips++;}
  return [...groups.values()].map(({unique,...g})=>({...g,id:g.driverId,trips:unique.size,distance:[...unique.values()].reduce((a,b)=>a+b,0),
    kmPerLiter:g.liters>0?g.fuelKm/g.liters:null,kwhPerKm:g.electricKm>0?g.kwh/g.electricKm:null,kmPerKwh:g.kwh>0?g.electricKm/g.kwh:null}));
}
