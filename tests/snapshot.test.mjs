import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalJson, snapshotIdFor } from '../server/snapshot.mjs';

test('canonical JSON ignores object key insertion order but preserves array order', () => {
  assert.equal(canonicalJson({ b: 2, a: { z: 3, c: 1 } }), canonicalJson({ a: { c: 1, z: 3 }, b: 2 }));
  assert.equal(snapshotIdFor({ rows: [1, 2] }), snapshotIdFor({ rows: [1, 2] }));
  assert.notEqual(snapshotIdFor({ rows: [1, 2] }), snapshotIdFor({ rows: [2, 1] }));
});
