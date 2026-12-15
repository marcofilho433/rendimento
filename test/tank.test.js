import test from 'node:test';
import assert from 'node:assert/strict';
import { tankCapacity, prepareLevels, estimateTripFuel } from '../src/tank.js';
import { matchRecords, totals, dateWindow } from '../src/analytics.js';
const levels=(values)=>values.map(([minute,data])=>({dateTime:new Date(Date.UTC(2026,11,8,12,minute)).toISOString(),data}));
const time=m=>Date.UTC(2026,11,8,12,m);
test('converte a queda percentual pela capacidade',()=>{
  const p=prepareLevels(levels([[0,80],[5,75],[10,70]]));
  assert.equal(tankCapacity({fuelTankCapacity:185}),185);
  assert.equal(tankCapacity({fuelTankCapacity:{volume:185}}),185);
  assert.equal(estimateTripFuel(p,185,time(0),time(10)).liters,18.5);
});
test('descarta abastecimento, lacunas e capacidade ausente',()=>{
  assert.equal(estimateTripFuel(prepareLevels(levels([[0,80],[5,90],[10,70]])),185,time(0),time(10)),null);
  assert.equal(estimateTripFuel(prepareLevels(levels([[0,80],[30,70]])),185,time(0),time(30)),null);
  assert.equal(estimateTripFuel([],null,time(0),time(10)),null);
});
test('prioriza consumo medido e identifica estimativas',()=>{
  const trips=[{id:'t1',device:{id:'d'},start:new Date(time(0)).toISOString(),stop:new Date(time(5)).toISOString(),distance:10},
    {id:'t2',device:{id:'d'},start:new Date(time(5)).toISOString(),stop:new Date(time(10)).toISOString(),distance:10}];
  const fuel=[{device:{id:'d'},dateTime:trips[0].stop,totalFuelUsed:4}];
  const result=matchRecords(trips,fuel,{start:time(0),end:time(11)},[{id:'d',fuelTankCapacity:185}],{d:levels([[0,80],[5,75],[10,70]])});
  assert.equal(result.quality.measured,1);assert.equal(result.quality.estimated,1);
  assert.equal(totals(result.rows).liters,13.25);
  assert.equal(matchRecords(trips,fuel,{start:time(0),end:time(11)},[{id:'d',fuelTankCapacity:185}],{d:levels([[0,80],[5,75],[10,70]])},false).rows.length,1);
});
test('limita o período',()=>assert.throws(()=>dateWindow('2026-01-01','2026-12-01')));
