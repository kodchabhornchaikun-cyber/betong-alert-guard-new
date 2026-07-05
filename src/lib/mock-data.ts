export type RiskLevel = "safe" | "watch" | "warning" | "critical";

export interface Location {
  id: string;
  name: string;
  subdistrict: string;
  lat: number;
  lng: number;
  riskScore: number;
  riskLevel: RiskLevel;
  soilMoisture: number; // %
  ndvi: number;
  ndmi: number;
  slope: number; // degrees
  rainfall: number; // mm/24h
  confidence: number; // %
  updatedAt: string; // ISO
}

export interface AlertRecord {
  id: string;
  location: string;
  level: RiskLevel;
  score: number;
  time: string; // ISO
  channel: string;
  status: string;
}

export const riskLabel: Record<RiskLevel, string> = {
  safe: "ปลอดภัย",
  watch: "เฝ้าระวัง",
  warning: "เตือนภัย",
  critical: "วิกฤต",
};

export const riskColor: Record<RiskLevel, string> = {
  safe: "#16a34a",
  watch: "#eab308",
  warning: "#f97316",
  critical: "#dc2626",
};

// อิโมจิ/ภาพประกอบขนาดใหญ่แสดงสถานการณ์ตามระดับความเสี่ยง (ธีมดินถล่ม) — ใส่เฉพาะระดับที่มี
// รูปแล้วเท่านั้น ระดับที่ยังไม่มีจะเป็น undefined และไม่แสดงรูป (รอแปะลิงก์เพิ่มทีหลัง)
export const riskEmojiImage: Partial<Record<RiskLevel, string>> = {
  safe: "https://ljqivbvulpcyvzfheskz.supabase.co/storage/v1/object/sign/assets/happy.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8wZTQ3NDEzZC03YjU3LTRjZmQtYjhiNC1iMTlhMGFiZDZhMDAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhc3NldHMvaGFwcHkucG5nIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc4MzIyMDkwNiwiZXhwIjoyMDk4NTgwOTA2fQ.0v5n7Tp02CyA12W0nqWWLXLW_WeuF6q_S8ZcILyvemU",
  watch:
    "https://ljqivbvulpcyvzfheskz.supabase.co/storage/v1/object/sign/assets/alret.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8wZTQ3NDEzZC03YjU3LTRjZmQtYjhiNC1iMTlhMGFiZDZhMDAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhc3NldHMvYWxyZXQucG5nIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc4MzIyMDczOCwiZXhwIjoyMDk4NTgwNzM4fQ.Rz-BWix2KpAk0Dq2Sf92MuArAye8e6csx72s402rXmc",
  warning:
    "https://ljqivbvulpcyvzfheskz.supabase.co/storage/v1/object/sign/assets/warning.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8wZTQ3NDEzZC03YjU3LTRjZmQtYjhiNC1iMTlhMGFiZDZhMDAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhc3NldHMvd2FybmluZy5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzgzMjIwNzgxLCJleHAiOjIwOTg1ODA3ODF9.f5yTjYCmOAQSyDEftHsAjja9yfoOemJqTJL7psMMDY0",
  critical:
    "https://ljqivbvulpcyvzfheskz.supabase.co/storage/v1/object/sign/assets/crisis.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8wZTQ3NDEzZC03YjU3LTRjZmQtYjhiNC1iMTlhMGFiZDZhMDAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhc3NldHMvY3Jpc2lzLnBuZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3ODMyMjAxNjUsImV4cCI6MjA5ODU4MDE2NX0.yMFo-6IdCVzpiHfCZu8i9-Ey4lDBHF1fKrSVzGGuhnw",
};

// Illustrative 24h trend for the dashboard chart — not tied to a specific
// location/table yet, so it stays static until a readings-ingestion pipeline exists.
export const rainfallSeries = [
  { time: "00:00", rainfall: 2, moisture: 45 },
  { time: "03:00", rainfall: 5, moisture: 48 },
  { time: "06:00", rainfall: 12, moisture: 54 },
  { time: "09:00", rainfall: 22, moisture: 61 },
  { time: "12:00", rainfall: 35, moisture: 68 },
  { time: "15:00", rainfall: 28, moisture: 72 },
  { time: "18:00", rainfall: 18, moisture: 70 },
  { time: "21:00", rainfall: 8, moisture: 66 },
];

export function formatThaiDateTime(iso: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(d);
}

export function formatRelativeThai(iso: string) {
  const diffMin = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return "เมื่อสักครู่";
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `${h} ชั่วโมงที่แล้ว`;
  return `${Math.floor(h / 24)} วันที่แล้ว`;
}
