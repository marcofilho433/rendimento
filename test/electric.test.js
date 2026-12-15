import test from 'node:test';
import assert from 'node:assert/strict';
import { matchRecords } from '../src/analytics.js';
import { energyTotals, groupEnergy, chargeSummary, batteryRows } from '../src/electric.js';
const start=Date.parse('2026-12-08T12:00:00Z'),stop=new Date(start+600000).toISOString();
const trip={id:'t1',device:{id:'d1'},driver:{id:'u1'},stop,distance:20};
test('associa energia elétrica sem exigir litros',()=>{
  const result=matchRecords([trip],[{device:{id:'d1'},dateTime:stop,totalEnergyUsedKwh:4,totalIdlingEnergyUsedKwh:1}],{start,end:start+700000});
  assert.equal(result.rows.length,0);assert.equal(result.quality.electricOnly,1);
  const total=energyTotals(result.energyRows);assert.equal(total.kwhPerKm,0.2);assert.equal(total.kmPerKwh,5);assert.equal(total.idleKwh,1);
  assert.equal(groupEnergy(result.energyRows,['deviceId']).length,1);
});
test('não mistura litros com kWh nem inventa leituras',()=>{
  const result=matchRecords([trip],[{device:{id:'d1'},dateTime:stop,totalFuelUsed:2,totalEnergyUsedKwh:3}],{start,end:start+700000});
  assert.equal(result.rows[0].liters,2);assert.equal(result.energyRows[0].kwh,3);assert.equal(result.energyRows[0].idleKwh,null);
  assert.equal(energyTotals([]).kwhPerKm,null);
});
test('separa recargas estimadas e estado da bateria',()=>{
  assert.deepEqual(chargeSummary([{energyConsumedKwh:4,chargeIsEstimated:true},{energyConsumedKwh:null}]),{count:2,known:1,kwh:4,estimated:1});
  const rows=batteryRows([{device:{id:'d1'},realTimeRangeRemainingMeanKm:80,dateTime:stop,statusData:[{diagnostic:{id:'DiagnosticStateOfChargeId'},data:65,dateTime:stop}]}]);
  assert.equal(rows[0].soc,65);assert.equal(rows[0].range,80);
});
