import type { RoadWay } from "./betong-roads";
import type { Location, RiskLevel } from "./mock-data";
import { getRiskLevel } from "./risk-score";
import roadRiskGeoJSON from "@/data/road-risk.json";

// PREVIEW/MOCK ONLY — this is a stand-in for the "risk within 100m of each road"
// output that scripts/gee/gee_editor/betong_landslide_susceptibility_rf.js
// (section 19) will eventually produce once it's run against a real Earth Engine
// landslide inventory. Until then, this approximates that output client-side so
// the road-coloring UI can be previewed today:
//   - a smooth, deterministic "terrain" baseline (mostly safe/watch) standing in
//     for the spatial susceptibility raster
//   - boosted near currently-monitored locations, decaying with distance, so the
//     preview stays visually consistent with real risk scores already on screen
// Once src/data/road-risk.json has real features (see loadRealRoadRiskPolygons
// below and src/data/README.md), the map prefers that instead automatically.

export interface RoadRiskSegment {
  points: [number, number][];
  riskPercent: number;
  riskLevel: RiskLevel;
}

const EARTH_RADIUS_M = 6371000;

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

// Deterministic low-frequency pseudo-terrain (0-100), same coordinates always
// produce the same value — no per-render flicker, no random seed to manage.
function baselineTerrainRisk(lat: number, lng: number): number {
  const wave =
    Math.sin(lat * 40) * Math.cos(lng * 35) * 0.6 + Math.sin(lat * 17 + lng * 23) * 0.4;
  return 22 + wave * 18; // roughly 4-40%, mostly safe/watch by default
}

// How far (m) a monitored location's real risk score can "bleed" onto nearby
// roads, decaying with distance — loosely mirrors buffering a risk raster.
const INFLUENCE_DECAY_M = 800;
const MAX_INFLUENCE_RADIUS_M = 3000;

export function computeMockRoadRiskSegments(
  roads: RoadWay[],
  locations: Location[],
): RoadRiskSegment[] {
  return roads.map((road) => {
    const [midLat, midLng] = road.points[Math.floor(road.points.length / 2)];

    let riskPercent = baselineTerrainRisk(midLat, midLng);

    for (const loc of locations) {
      const distanceM = haversineMeters(midLat, midLng, loc.lat, loc.lng);
      if (distanceM > MAX_INFLUENCE_RADIUS_M) continue;
      const influence = loc.riskScore * Math.exp(-distanceM / INFLUENCE_DECAY_M);
      riskPercent = Math.max(riskPercent, influence);
    }

    riskPercent = Math.round(Math.max(0, Math.min(100, riskPercent)));

    return {
      points: road.points,
      riskPercent,
      riskLevel: getRiskLevel(riskPercent),
    };
  });
}

// --- Real data (once section 19's export exists) --------------------------

export interface RoadRiskPolygon {
  // Leaflet ring format: [lat, lng][][], one ring array per polygon "hole"
  // (outer ring first). Converted from GeoJSON's [lng, lat] winding.
  rings: [number, number][][];
  riskPercent: number;
  riskLevel: RiskLevel;
  color: string; // e.g. "#16a34a"
}

const VALID_RISK_LEVELS: RiskLevel[] = ["safe", "watch", "warning", "critical"];

function isRiskLevel(value: unknown): value is RiskLevel {
  return typeof value === "string" && (VALID_RISK_LEVELS as string[]).includes(value);
}

// True once src/data/road-risk.json has been overwritten with a real export
// from section 19 of the GEE training script (see src/data/README.md).
export function hasRealRoadRiskData(): boolean {
  return (roadRiskGeoJSON as GeoJSON.FeatureCollection).features.length > 0;
}

export function loadRealRoadRiskPolygons(): RoadRiskPolygon[] {
  const fc = roadRiskGeoJSON as GeoJSON.FeatureCollection;
  return fc.features
    .filter((f): f is GeoJSON.Feature<GeoJSON.Polygon> => f.geometry?.type === "Polygon")
    .map((f) => {
      const props = f.properties ?? {};
      const riskLevel = isRiskLevel(props.risk_level) ? props.risk_level : "safe";
      const rings = f.geometry.coordinates.map((ring) =>
        ring.map(([lng, lat]) => [lat, lng] as [number, number]),
      );
      const rawColor = typeof props.color === "string" ? props.color : "16a34a";
      return {
        rings,
        riskPercent: Math.round(Number(props.risk_percent) || 0),
        riskLevel,
        color: rawColor.startsWith("#") ? rawColor : `#${rawColor}`,
      };
    });
}
