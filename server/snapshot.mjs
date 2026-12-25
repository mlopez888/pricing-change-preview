import { createHash } from 'node:crypto';

export function canonicalJson(value) {
  return JSON.stringify(value, (_key, item) => {
    if (item === null || Array.isArray(item) || typeof item !== 'object') return item;
    return Object.fromEntries(Object.entries(item).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0));
  });
}

export function snapshotIdFor(previewWithoutId) {
  return `sha256:${createHash('sha256').update(canonicalJson(previewWithoutId)).digest('hex')}`;
}
