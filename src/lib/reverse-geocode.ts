// Reverse geocoding via OpenStreetMap Nominatim — free, no API key, matches the
// OSM data already used for the district boundary and road network elsewhere in this app.
export async function reverseGeocode(lat: number, lng: number, signal?: AbortSignal): Promise<string | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=th&zoom=16`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = await res.json();
  const a = data.address;
  if (!a) return data.display_name ?? null;

  const parts = [
    a.village || a.suburb || a.neighbourhood || a.hamlet,
    a.subdistrict || a.city_district,
    a.county || a.city || a.town,
    a.state,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(", ") : (data.display_name ?? null);
}
