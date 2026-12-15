import test from 'node:test';
import assert from 'node:assert/strict';
import { getRisk } from '../src/risk.js';

test('classifica os limites de rendimento', () => {
  assert.equal(getRisk(79, 10, 3, 10), 'high');
  assert.equal(getRisk(80, 10, 3, 10), 'medium');
  assert.equal(getRisk(99, 10, 3, 10), 'medium');
  assert.equal(getRisk(100, 10, 3, 10), 'low');
});
test('não classifica amostras insuficientes ou sem média', () => {
  assert.equal(getRisk(10, 1, 2, 10), 'unknown');
  assert.equal(getRisk(10, 0, 3, 10), 'unknown');
  assert.equal(getRisk(10, 1, 3, null), 'unknown');
});
