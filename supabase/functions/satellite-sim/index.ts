// Simulated satellite pass for the Betong landslide alert demo.
//
// Invoked via POST (no body needed) from the "จำลองข้อมูลดาวเทียมรอบใหม่" button
// in src/components/satellite-panel.tsx. Draws a random sample from the
// bundled synthetic dataset (dataset.ts, derived from a 1000-row landslide
// training set) for every row in `locations` and writes it back, so the
// dashboard/map/risk-score pipeline reacts exactly as it would to a real
// satellite/sensor refresh. This stands in for a real Sentinel-1/2 ingestion
// job until one exists.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { satelliteSamples } from "./dataset.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

function randomSample() {
  return satelliteSamples[Math.floor(Math.random() * satelliteSamples.length)];
}

async function runPass() {
  const { data: locations, error } = await supabase.from("locations").select("id");
  if (error || !locations?.length) throw error ?? new Error("no locations found");

  const now = new Date().toISOString();
  let updated = 0;

  for (const loc of locations) {
    const [slope, rainfall, ndvi, ndmi, moisture] = randomSample();
    const { error: updErr } = await supabase
      .from("locations")
      .update({
        slope,
        rainfall,
        ndvi,
        ndmi,
        soil_moisture: Math.round(moisture * 100),
        confidence: 78 + Math.round(Math.random() * 19),
        updated_at: now,
      })
      .eq("id", loc.id);
    if (updErr) console.error("failed to update location", loc.id, updErr);
    else updated++;
  }

  return { updated, at: now };
}

// Invoked directly from the browser via supabase.functions.invoke, which
// needs CORS headers on every response, including the preflight OPTIONS
// request.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const result = await runPass();
    return Response.json(result, { headers: corsHeaders });
  } catch (err) {
    console.error("satellite-sim error", err);
    return new Response("internal error", { status: 500, headers: corsHeaders });
  }
});
