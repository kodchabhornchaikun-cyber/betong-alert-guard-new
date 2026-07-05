# src/data/road-risk.json

Placeholder for the real per-road landslide risk output. While this file's
`features` array is empty, the map falls back to the client-side mock in
`src/lib/road-risk.ts`. Once real data exists, replace this file's contents
and the app automatically switches to it — no code changes needed.

## How to produce the real file

1. Get a real landslide inventory (points) for Betong — DMR (กรมทรัพยากรธรณี),
   ปภ., or NASA Global Landslide Catalog. Upload it as an Earth Engine Table
   asset, then in `scripts/gee/gee_editor/betong_landslide_susceptibility_rf.js`
   set `HAS_LANDSLIDE_INVENTORY = true` and `LANDSLIDE_ASSET_ID` to that asset.
2. Get the road network as an asset: run `node scripts/export-roads-geojson.mjs`
   from the repo root, upload the resulting `scripts/output/betong-roads.geojson`
   as a Table asset, then set `INCLUDE_ROADS = true` and `ROADS_ASSET_ID`.
3. Paste the whole script into https://code.earthengine.google.com/ and Run.
   Check the Console for accuracy/kappa/AUC — these only mean something once
   step 1 uses a real inventory (not the built-in DEMO points).
4. Go to the **Tasks** tab and run the `betong_road_risk_100m_buffer` export
   task. It lands in Google Drive under the `betong_landslide_susceptibility`
   folder as GeoJSON.
5. Download that file and overwrite `src/data/road-risk.json` with it
   (same filename, this location).

That's it — `src/lib/road-risk.ts` reads this file at build time and
`src/components/risk-map.tsx` automatically prefers it over the mock overlay
whenever it has at least one feature.
