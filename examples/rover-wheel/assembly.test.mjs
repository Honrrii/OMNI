import assert from 'node:assert/strict';
import test from 'node:test';
import {assembly, billOfMaterials, catalog, positionAt} from './assembly.mjs';

test('every installed instance has a unique ID and matches the parts list', () => {
  const ids = assembly.map(instance => instance.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(assembly.every(({key}) => key in catalog));
  const bom = billOfMaterials();
  assert.equal(bom.length, 4);
  assert.equal(bom.reduce((n, row) => n + row.quantity, 0), ids.length);
  assert.deepEqual(bom.flatMap(row => row.ids).sort(), [...ids].sort());
  assert.deepEqual(bom.find(row => row.key === 'BOLT').ids, [
    'bolt-01', 'bolt-02', 'bolt-03', 'bolt-04', 'bolt-05',
  ]);
});

test('two arbitrary slider round trips return exactly to installed positions', () => {
  const before = billOfMaterials();
  for (const instance of assembly) {
    for (const x of [0.37, 0.88]) {
      if (instance.key !== 'RIM') assert.notDeepEqual(positionAt(instance, x), instance.installed);
      assert.deepEqual(positionAt(instance, 0), instance.installed);
    }
  }
  assert.deepEqual(billOfMaterials(), before);
});

test('slider contract rejects invalid fractions', () => {
  for (const bad of [-0.1, 1.1, NaN, Infinity]) assert.throws(() => positionAt(assembly[0], bad), RangeError);
});
