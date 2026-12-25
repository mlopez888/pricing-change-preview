export async function fetchPreview(proposedUnitAmountCents, { signal, fetchImpl = fetch } = {}) {
  const response = await fetchImpl('/api/previews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ proposedUnitAmountCents }),
    signal,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message ?? 'Preview unavailable.');
  return payload;
}
