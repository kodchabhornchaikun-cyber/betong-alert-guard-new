// Haversine distance between two lat/lng points, in meters.
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function findNearestLocation<T extends { lat: number; lng: number }>(
  locations: T[],
  lat: number,
  lng: number,
) {
  let nearest: T | null = null;
  let distanceM = Infinity;
  for (const loc of locations) {
    const d = haversineMeters(lat, lng, loc.lat, loc.lng);
    if (d < distanceM) {
      distanceM = d;
      nearest = loc;
    }
  }
  return nearest ? { location: nearest, distanceM } : null;
}

export function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters)} ม.`;
  return `${(meters / 1000).toFixed(1)} กม.`;
}

// Simple rectangular check against betongBounds ([[south, west], [north, east]]).
export function isWithinBounds(lat: number, lng: number, bounds: [[number, number], [number, number]]) {
  const [[south, west], [north, east]] = bounds;
  return lat >= south && lat <= north && lng >= west && lng <= east;
}
