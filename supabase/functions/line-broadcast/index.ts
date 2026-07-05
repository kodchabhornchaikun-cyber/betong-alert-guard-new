// LINE broadcast notifier for the Betong landslide alert bot.
//
// Invoked via POST { action: "check" | "preview" }:
// - "check": run on a schedule by the `line-broadcast-check` pg_cron job
//   (see the accompanying migration). Scores every row in `locations` and,
//   for any location whose score has crossed the configured threshold into
//   a *new* risk level (compared to its own last logged alert), broadcasts
//   a LINE text message to every OA friend and logs a row in `alerts`.
//   Locations whose level hasn't changed since their last alert are skipped
//   so the same warning isn't repeated on every tick.
// - "preview": read-only, no LINE message is sent and no `alerts` row is
//   written. Returns the text that *would* be broadcast right now for the
//   worst-scoring location. Used by the "ส่งข้อความทดสอบ" button in
//   /line-oa so admins can see real content without spamming real users.
import { createClient } from "jsr:@supabase/supabase-js@2";

const LINE_CHANNEL_ACCESS_TOKEN = Deno.env.get("LINE_CHANNEL_ACCESS_TOKEN")!;

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// Mirrors src/lib/risk-score.ts — kept in sync manually since this function
// runs on Deno and can't import the Vite app's TS sources directly.
const RISK_WEIGHTS = { slope: 0.25, rainfall: 0.5, vegetation: 0.25 };
const RISK_THRESHOLDS = { watch: 35, warning: 55, critical: 75 };

function clampScore10(value: number, max: number) {
  return Math.max(0, Math.min(10, (value / max) * 10));
}

function calculateRiskScore({
  slope,
  ndvi,
  rainfall,
  soilMoisture,
}: {
  slope: number;
  ndvi: number;
  rainfall: number;
  soilMoisture: number;
}): number {
  const slopeScore = clampScore10(slope, 40);
  const rainfallScore = clampScore10(rainfall, 150) * 0.6 + clampScore10(soilMoisture, 100) * 0.4;
  const vegetationScore = clampScore10((1 - ndvi) * 10, 10);
  const raw =
    RISK_WEIGHTS.slope * slopeScore +
    RISK_WEIGHTS.rainfall * rainfallScore +
    RISK_WEIGHTS.vegetation * vegetationScore;
  return Math.round(Math.max(0, Math.min(100, raw * 10)));
}

type RiskLevel = "safe" | "watch" | "warning" | "critical";

function getRiskLevel(score: number): RiskLevel {
  if (score >= RISK_THRESHOLDS.critical) return "critical";
  if (score >= RISK_THRESHOLDS.warning) return "warning";
  if (score >= RISK_THRESHOLDS.watch) return "watch";
  return "safe";
}

const LEVEL_META: Record<Exclude<RiskLevel, "safe">, { label: string; advice: string }> = {
  watch: { label: "เฝ้าระวัง", advice: "โปรดติดตามสถานการณ์สภาพอากาศและระดับน้ำอย่างใกล้ชิด" },
  warning: { label: "เตือนภัย", advice: "โปรดเฝ้าระวังและเตรียมพร้อมอพยพหากมีคำเตือนเพิ่มเติม" },
  critical: { label: "วิกฤต", advice: "โปรดอพยพออกจากพื้นที่เสี่ยงตามเส้นทางที่ปลอดภัยโดยด่วน" },
};

function nowThai() {
  return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(new Date());
}

interface ScoredLocation {
  id: string;
  name: string;
  subdistrict: string;
  lat: number;
  lng: number;
  riskScore: number;
  riskLevel: RiskLevel;
}

async function fetchScoredLocations(): Promise<ScoredLocation[]> {
  const { data, error } = await supabase
    .from("locations")
    .select("id, name, subdistrict, lat, lng, slope, ndvi, rainfall, soil_moisture");
  if (error || !data?.length) throw error ?? new Error("no locations found");

  return data.map((row) => {
    const riskScore = calculateRiskScore({
      slope: Number(row.slope),
      ndvi: Number(row.ndvi),
      rainfall: Number(row.rainfall),
      soilMoisture: Number(row.soil_moisture),
    });
    return {
      id: row.id,
      name: row.name,
      subdistrict: row.subdistrict,
      lat: row.lat,
      lng: row.lng,
      riskScore,
      riskLevel: getRiskLevel(riskScore),
    };
  });
}

function buildAlertText(loc: ScoredLocation & { riskLevel: Exclude<RiskLevel, "safe"> }) {
  const meta = LEVEL_META[loc.riskLevel];
  return [
    `🚨 แจ้งเตือนภัยดินถล่ม (ระดับ${meta.label})`,
    `📍 ${loc.name}, ตำบล${loc.subdistrict}`,
    `📊 คะแนนความเสี่ยง: ${loc.riskScore}/100`,
    `🕐 เวลา: ${nowThai()}`,
    `🗺️ แผนที่: https://maps.google.com/?q=${loc.lat},${loc.lng}`,
    ``,
    meta.advice,
  ].join("\n");
}

async function broadcast(messages: { type: "text"; text: string }[]) {
  const res = await fetch("https://api.line.me/v2/bot/message/broadcast", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${LINE_CHANNEL_ACCESS_TOKEN}`,
    },
    body: JSON.stringify({ messages }),
  });
  if (!res.ok) {
    console.error("LINE broadcast failed", res.status, await res.text());
  }
  return res.ok;
}

async function getSettings() {
  const { data } = await supabase
    .from("notification_settings")
    .select("enabled, threshold")
    .eq("id", "default")
    .maybeSingle();
  if (!data) return { enabled: true, threshold: 70 };
  return { enabled: data.enabled as boolean, threshold: Number(data.threshold) };
}

async function runCheck() {
  const settings = await getSettings();
  if (!settings.enabled) return { sent: 0, reason: "disabled" };

  const scored = await fetchScoredLocations();
  const triggered = scored.filter(
    (l): l is ScoredLocation & { riskLevel: Exclude<RiskLevel, "safe"> } =>
      l.riskLevel !== "safe" && l.riskScore >= settings.threshold,
  );
  if (triggered.length === 0) return { sent: 0 };

  // Only (re-)notify locations whose level actually changed since the last
  // alert we logged for them — otherwise a sustained critical reading would
  // re-broadcast to the whole town on every cron tick.
  const toSend: typeof triggered = [];
  for (const loc of triggered) {
    const { data: last } = await supabase
      .from("alerts")
      .select("level")
      .eq("location_id", loc.id)
      .order("sent_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (last?.level !== loc.riskLevel) toSend.push(loc);
  }
  if (toSend.length === 0) return { sent: 0 };

  let sentCount = 0;
  const LINE_BROADCAST_MESSAGE_LIMIT = 5;
  for (let i = 0; i < toSend.length; i += LINE_BROADCAST_MESSAGE_LIMIT) {
    const chunk = toSend.slice(i, i + LINE_BROADCAST_MESSAGE_LIMIT);
    const ok = await broadcast(chunk.map((loc) => ({ type: "text", text: buildAlertText(loc) })));
    const { error } = await supabase.from("alerts").insert(
      chunk.map((loc) => ({
        location_id: loc.id,
        level: loc.riskLevel,
        score: loc.riskScore,
        channel: "line",
        status: ok ? "sent" : "failed",
      })),
    );
    if (error) console.error("failed to log alert rows", error);
    if (ok) sentCount += chunk.length;
  }

  return { sent: sentCount, triggered: toSend.length };
}

async function runPreview() {
  const scored = await fetchScoredLocations();
  const worst = scored.reduce((a, b) => (b.riskScore > a.riskScore ? b : a));
  if (worst.riskLevel === "safe") {
    return { text: null, location: worst.name, score: worst.riskScore, level: worst.riskLevel };
  }
  return {
    text: buildAlertText(worst as ScoredLocation & { riskLevel: Exclude<RiskLevel, "safe"> }),
    location: worst.name,
    score: worst.riskScore,
    level: worst.riskLevel,
  };
}

// The "preview" action is called directly from the browser (/line-oa's test
// button) via supabase.functions.invoke, which needs CORS headers on every
// response, including the preflight OPTIONS request.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  let body: { action?: string } = {};
  try {
    body = await req.json();
  } catch {
    // no/invalid JSON body -> fall through to the default "check" action
  }

  try {
    const result = body.action === "preview" ? await runPreview() : await runCheck();
    return Response.json(result, { headers: corsHeaders });
  } catch (err) {
    console.error("line-broadcast error", err);
    return new Response("internal error", { status: 500, headers: corsHeaders });
  }
});
