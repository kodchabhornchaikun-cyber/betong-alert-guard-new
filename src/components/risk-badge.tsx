import { cn } from "@/lib/utils";
import { riskLabel, type RiskLevel } from "@/lib/mock-data";

const styles: Record<RiskLevel, string> = {
  safe: "bg-safe/15 text-safe border-safe/30",
  watch: "bg-watch/20 text-watch border-watch/40",
  warning: "bg-warning/15 text-warning border-warning/30",
  critical: "bg-critical/15 text-critical border-critical/30",
};

// อิโมจิสีตามระดับความเสี่ยง เพื่อให้สแกนดูสถานการณ์ได้เร็วแบบ user-friendly โดยไม่ต้อง
// อ่านข้อความ (เขียว = ปลอดภัย, เหลือง = เฝ้าระวัง, ส้ม = เตือนภัย, แดง = วิกฤต)
const emoji: Record<RiskLevel, string> = {
  safe: "🟢",
  watch: "🟡",
  warning: "🟠",
  critical: "🔴",
};

export function RiskBadge({ level, className }: { level: RiskLevel; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        styles[level],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("leading-none", { "animate-pulse": level === "critical" })}
      >
        {emoji[level]}
      </span>
      {riskLabel[level]}
    </span>
  );
}
