import test from 'node:test';
import assert from 'node:assert/strict';
import { comparisonApplies } from '../src/verificationState.mjs';

test('comparison is hidden until a result matches a real current preview', () => {
  assert.equal(comparisonApplies({ kind: 'idle' }, null), false);
  assert.equal(comparisonApplies({ kind: 'ready', payload: { snapshotId: 'old' } }, null), false);
  assert.equal(comparisonApplies({ kind: 'loading' }, { snapshotId: 'new' }), false);
  assert.equal(comparisonApplies({ kind: 'ready', payload: { snapshotId: 'old' } }, { snapshotId: 'new' }), false);
  assert.equal(comparisonApplies({ kind: 'ready', payload: { snapshotId: 'new' } }, { snapshotId: 'new' }), true);
});
