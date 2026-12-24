// A new CDN edge can briefly return a gateway error. Retry once within
// the original timeout, leaving permanent errors to the caller's fallback.
export async function fetchAsset(url) {
  const signal = AbortSignal.timeout?.(30000);
  try {
    const response = await fetch(url, { signal });
    if (response.status < 500) return response;
    await response.body?.cancel();
  } catch (error) {
    if (signal?.aborted) throw error;
  }
  await new Promise(resolve => setTimeout(resolve, 350));
  return fetch(url, { signal });
}
