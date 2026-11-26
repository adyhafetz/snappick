const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The pickup a notification points at. Anything that is not a pickup id is ignored, so it cannot steer the app elsewhere. */
export function pickupIdFromNotification(data: unknown): string | null {
  const id = (data as { request_id?: unknown } | null | undefined)?.request_id;
  return typeof id === 'string' && UUID.test(id) ? id : null;
}
