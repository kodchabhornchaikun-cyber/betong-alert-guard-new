// Converts the real Betong road network already committed in src/lib/betong-roads.ts
// into a standalone GeoJSON FeatureCollection, so it can be uploaded as a Google Earth
// Engine Table asset (Assets tab > NEW > Shape files) for use by
// scripts/gee/gee_editor/betong_landslide_susceptibility_rf.js (INCLUDE_ROADS +
// ROADS_ASSET_ID, and the section 19 "risk on roads within 100m" export).
//
// Usage: node scripts/export-roads-geojson.mjs
// Output: scripts/output/betong-roads.geojson

import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dirname, "..", "src", "lib", "betong-roads.ts");
const outDir = path.join(__dirname, "output");
const outPath = path.join(outDir, "betong-roads.geojson");

const source = readFileSync(srcPath, "utf8");

const marker = "export const betongRoads: RoadWay[] = ";
const start = source.indexOf(marker);
if (start === -1) {
  throw new Error(`Could not find "${marker}" in ${srcPath}`);
}
const arrayStart = start + marker.length;
const arrayEnd = source.indexOf(";\n", arrayStart);
if (arrayEnd === -1) {
  throw new Error("Could not find end of betongRoads array literal");
}

const roads = JSON.parse(source.slice(arrayStart, arrayEnd));

// betongRoads stores points as [lat, lng] (Leaflet convention). GeoJSON requires
// [lng, lat] (Position = [x, y]).
const features = roads.map((road, i) => ({
  type: "Feature",
  properties: { id: i },
  geometry: {
    type: "LineString",
    coordinates: road.points.map(([lat, lng]) => [lng, lat]),
  },
}));

const featureCollection = {
  type: "FeatureCollection",
  features,
};

mkdirSync(outDir, { recursive: true });
writeFileSync(outPath, JSON.stringify(featureCollection));

console.log(`Wrote ${features.length} road features to ${outPath}`);
console.log(
  "Next: Earth Engine Code Editor > Assets tab > NEW > Shape files > upload this .geojson file.",
);
