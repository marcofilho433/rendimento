import test from 'node:test';
import assert from 'node:assert/strict';
import { groupCharges } from '../src/chargeGroups.js';

test('agrupa recargas por ativo e preserva sessões em ordem cronológica', () => {
  const rows = [
    { id: '1', device: { id: 'a' }, startTime: '2026-12-01T10:00:00Z', energyConsumedKwh: 4 },
    { id: '2', device: { id: 'a' }, startTime: '2026-12-02T10:00:00Z', energyConsumedKwh: 6 },
    { id: '3', device: { id: 'b' }, startTime: '2026-12-01T10:00:00Z' }
  ];
  const groups = groupCharges(rows, id => 'Ativo ' + id);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].asset, 'Ativo a');
  assert.equal(groups[0].count, 2);
  assert.equal(groups[0].energy, 10);
  assert.equal(groups[0].children[0].id, 'charge:2');
  assert.equal(groups[1].energy, null);
});

test('mantém recargas sem ativo ou energia identificada', () => {
  const [group] = groupCharges([{ startTime: 'inválido' }], id => id);
  assert.equal(group.asset, 'Ativo não identificado');
  assert.equal(group.latest, null);
  assert.equal(group.energy, null);
});