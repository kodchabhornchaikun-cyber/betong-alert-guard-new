// LINE Messaging API webhook for the Betong landslide alert bot.
//
// Handles the "เช็กระดับความเสี่ยงวันนี้" rich menu button (button 2): replies with
// a Flex Message summarizing today's worst-case risk across `locations`.
// Buttons 1 and 3 are plain `uri` actions on the rich menu (map / safety guide
// pages) and never reach this function — LINE opens the browser directly.
import { createClient } from "jsr:@supabase/supabase-js@2";

const LINE_CHANNEL_ACCESS_TOKEN = Deno.env.get("LINE_CHANNEL_ACCESS_TOKEN")!;
const LINE_CHANNEL_SECRET = Deno.env.get("LINE_CHANNEL_SECRET")!;
const SITE_MAP_URL = Deno.env.get("SITE_MAP_URL") ?? "https://www.google.com/maps/search/?api=1&query=5.77,101.07";
const SITE_SAFETY_URL = Deno.env.get("SITE_SAFETY_URL") ?? "https://www.google.com/maps/search/?api=1&query=5.77,101.07";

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

// Collapse the dashboard's 4 levels down to the 3-color scheme requested for
// the LINE summary: เขียว=ปกติ, เหลือง=เฝ้าระวัง, แดง=อพยพ.
const LEVEL_META: Record<
  "green" | "yellow" | "red",
  { label: string; color: string; advice: string }
> = {
  green: {
    label: "🟢 ปกติ",
    color: "#16a34a",
    advice: "สภาพอากาศและความชื้นดินอยู่ในเกณฑ์ปกติ ใช้ชีวิตได้ตามปกติ แต่ควรติดตามข่าวสารต่อเนื่อง",
  },
  yellow: {
    label: "🟡 เฝ้าระวัง",
    color: "#eab308",
    advice: "ปริมาณฝนสะสม/ความชื้นดินเริ่มสูง โปรดเฝ้าระวังและเตรียมพร้อมอพยพหากมีคำเตือนเพิ่มเติม",
  },
  red: {
    label: "🔴 อพยพ",
    color: "#dc2626",
    advice: "ความเสี่ยงดินถล่มอยู่ในระดับวิกฤต โปรดอพยพออกจากพื้นที่เสี่ยงตามเส้นทางที่ปลอดภัยทันที",
  },
};

function toColorLevel(level: RiskLevel): "green" | "yellow" | "red" {
  if (level === "critical") return "red";
  if (level === "safe") return "green";
  return "yellow";
}

function verifySignature(body: string, signature: string | null, secret: string) {
  if (!signature) return Promise.resolve(false);
  return crypto.subtle
    .importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
    .then((key) => crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)))
    .then((sig) => {
      const expected = btoa(String.fromCharCode(...new Uint8Array(sig)));
      return expected === signature;
    });
}

async function replyMessage(replyToken: string, messages: unknown[]) {
  const res = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${LINE_CHANNEL_ACCESS_TOKEN}`,
    },
    body: JSON.stringify({ replyToken, messages }),
  });
  if (!res.ok) {
    console.error("LINE reply failed", res.status, await res.text());
  }
}

function nowThai() {
  return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(new Date());
}

async function buildRiskFlexMessage() {
  const { data, error } = await supabase
    .from("locations")
    .select("name, subdistrict, slope, ndvi, rainfall, soil_moisture");

  if (error || !data?.length) {
    return {
      type: "text",
      text: "ขออภัย ระบบไม่สามารถดึงข้อมูลความเสี่ยงวันนี้ได้ กรุณาลองใหม่อีกครั้ง หรือดูแผนที่จุดเสี่ยงภัยแทน",
    };
  }

  const scored = data.map((row) => {
    const riskScore = calculateRiskScore({
      slope: Number(row.slope),
      ndvi: Number(row.ndvi),
      rainfall: Number(row.rainfall),
      soilMoisture: Number(row.soil_moisture),
    });
    return { ...row, riskScore, riskLevel: getRiskLevel(riskScore) };
  });

  const worst = scored.reduce((a, b) => (b.riskScore > a.riskScore ? b : a));
  const avgRainfall = scored.reduce((sum, r) => sum + Number(r.rainfall), 0) / scored.length;
  const meta = LEVEL_META[toColorLevel(worst.riskLevel)];

  const row = (label: string, value: string) => ({
    type: "box",
    layout: "baseline",
    contents: [
      { type: "text", text: label, size: "sm", color: "#666666", flex: 3 },
      { type: "text", text: value, size: "sm", color: "#111111", weight: "bold", flex: 4, wrap: true },
    ],
  });

  const flex = {
    type: "flex",
    altText: `ระดับเตือนภัยดินถล่ม อ.เบตงวันนี้: ${meta.label}`,
    contents: {
      type: "bubble",
      size: "mega",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: meta.color,
        paddingAll: "16px",
        contents: [
          { type: "text", text: "แจ้งเตือนภัยดินถล่ม อ.เบตง", color: "#ffffff", size: "sm" },
          { type: "text", text: meta.label, color: "#ffffff", size: "xxl", weight: "bold", margin: "sm" },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        paddingAll: "20px",
        contents: [
          row("📍 จุดเสี่ยงสูงสุด", `${worst.name} (${worst.subdistrict})`),
          row("📊 คะแนนความเสี่ยง", `${worst.riskScore}/100`),
          row("🌧️ ฝนสะสมเฉลี่ย 24 ชม.", `${avgRainfall.toFixed(0)} มม.`),
          row("💧 ความชื้นดิน", `${worst.soil_moisture}%`),
          { type: "separator", margin: "md" },
          { type: "text", text: meta.advice, wrap: true, size: "sm", color: "#444444", margin: "md" },
          { type: "text", text: `อัปเดตล่าสุด: ${nowThai()}`, size: "xxs", color: "#999999", margin: "md" },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        paddingAll: "12px",
        contents: [
          {
            type: "button",
            style: "primary",
            color: meta.color,
            height: "sm",
            action: { type: "uri", label: "ดูแผนที่จุดเสี่ยงภัย", uri: SITE_MAP_URL },
          },
          {
            type: "button",
            style: "secondary",
            height: "sm",
            action: { type: "uri", label: "คู่มือเอาตัวรอด", uri: SITE_SAFETY_URL },
          },
        ],
      },
    },
  };

  return flex;
}

async function handleEvent(event: any) {
  const isCheckRiskToday =
    (event.type === "postback" && event.postback?.data === "action=check_risk_today") ||
    (event.type === "message" &&
      event.message?.type === "text" &&
      event.message.text?.trim() === "เช็กระดับความเสี่ยงวันนี้");

  if (!isCheckRiskToday || !event.replyToken) return;

  const message = await buildRiskFlexMessage();
  await replyMessage(event.replyToken, [message]);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("ok", { status: 200 });
  }

  const bodyText = await req.text();
  const signature = req.headers.get("x-line-signature");
  const valid = await verifySignature(bodyText, signature, LINE_CHANNEL_SECRET);
  if (!valid) {
    return new Response("invalid signature", { status: 401 });
  }

  let payload: { events?: any[] };
  try {
    payload = JSON.parse(bodyText);
  } catch {
    return new Response("bad request", { status: 400 });
  }

  await Promise.all((payload.events ?? []).map(handleEvent));

  return new Response("ok", { status: 200 });
});
