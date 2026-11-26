/** True for a failure caused by having no working connection, as opposed to the server refusing the request. */
export function isNetworkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : (error as { message?: unknown } | null)?.message;
  return typeof message === 'string' && /network|fetch failed|failed to fetch|timed? ?out|offline|unable to resolve host|ECONN|ENOTFOUND|socket/i.test(message);
}
