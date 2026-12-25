async function jsonResponse(response) {
  const payload = await response.json();
  if (!response.ok) throw Object.assign(new Error(payload.error?.message ?? 'Review request failed.'), { code: payload.error?.code, status: response.status });
  return payload;
}

export async function fetchLatestReview(fetchImpl = fetch) {
  return (await jsonResponse(await fetchImpl('/api/reviews/latest'))).review;
}

export async function fetchReviewByRequestKey(key, fetchImpl = fetch) {
  return (await jsonResponse(await fetchImpl(`/api/reviews/requests/${key}`))).review;
}

export async function recordReview(request, { fetchImpl = fetch, signal } = {}) {
  return jsonResponse(await fetchImpl('/api/reviews', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request), signal,
  }));
}
