import test from 'node:test';
import assert from 'node:assert/strict';
import { driverOverview } from '../src/driverOverview.js';
test('consolida por motorista sem duplicar viagens híbridas',()=>{
  const fuel=[{tripId:'t1',driverId:'a',km:20,liters:4,source:'estimated'}];
  const electric=[{tripId:'t1',driverId:'a',km:20,kwh:5},{tripId:'t2',driverId:'b',km:10,kwh:2}];
  const [a,b]=driverOverview(fuel,electric);
  assert.equal(a.trips,1);assert.equal(a.distance,20);assert.equal(a.kmPerLiter,5);assert.equal(a.kwhPerKm,0.25);assert.equal(a.estimated,1);
  assert.equal(b.kmPerLiter,null);assert.equal(b.kmPerKwh,5);
});
