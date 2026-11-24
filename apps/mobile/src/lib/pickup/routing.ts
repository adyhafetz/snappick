export type RouteInfo = {
  coordinates: [number, number][];
  distanceKm: number;
  durationMins: number;
  distanceFormatted: string;
  durationFormatted: string;
  isDrivingRoute: boolean;
};

/**
 * Calculates straight line distance (Haversine formula) in kilometers.
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

export function formatDuration(durationMins: number): string {
  if (durationMins < 1) return '< 1 min';
  if (durationMins >= 60) {
    const hours = Math.floor(durationMins / 60);
    const mins = Math.round(durationMins % 60);
    return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
  }
  return `${Math.round(durationMins)} min`;
}

/**
 * Straight-line estimate between two points, computed on the device. It is deliberately NOT a driving route:
 * a routing service would have to receive the collector's position and the exact pickup coordinates (AGENTS.md rule 6:
 * exact coordinates stay in pickup_request_private_details and never go to a third party). Real turn-by-turn directions
 * come from the collector's own maps app (the Navigate button), which they choose to open.
 */
export function estimateRoute(startLat: number, startLng: number, destLat: number, destLng: number): RouteInfo {
  const straightDist = calculateHaversineDistance(startLat, startLng, destLat, destLng);
  // Rough estimate assuming ~35 km/h driving speed in urban Perak
  const mins = Math.max(1, (straightDist / 35) * 60);
  return {
    coordinates: [
      [startLng, startLat],
      [destLng, destLat],
    ],
    distanceKm: Math.round(straightDist * 10) / 10,
    durationMins: Math.round(mins),
    distanceFormatted: formatDistance(straightDist),
    durationFormatted: formatDuration(mins),
    isDrivingRoute: false,
  };
}
