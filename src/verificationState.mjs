export function comparisonApplies(state, preview) {
  return Boolean(preview && state.kind === 'ready' && state.payload?.snapshotId === preview.snapshotId);
}
