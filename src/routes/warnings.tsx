import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PublicLayout } from "@/components/public-layout";
import { formatThaiDateTime, riskEmojiImage } from "@/lib/mock-data";
import { fetchAlerts, fetchLocations } from "@/lib/queries";
import { RiskBadge } from "@/components/risk-badge";
import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/warnings")({
  head: () => ({ meta: [{ title: "คำเตือนล่าสุด — ระบบเตือนภัยดินถล่ม" }] }),
  component: Warnings,
});

function Warnings() {
  const { data: locations = [] } = useQuery({ queryKey: ["locations"], queryFn: fetchLocations });
  const { data: alertHistory = [] } = useQuery({ queryKey: ["alerts"], queryFn: fetchAlerts });
  const active = locations.filter((l) => l.riskLevel === "critical" || l.riskLevel === "warning");
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-warning">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">คำเตือนภัยล่าสุด</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              พื้นที่ที่มีความเสี่ยงระดับเตือนภัยขึ้นไป ต้องเฝ้าระวังหรืออพยพตามคำแนะนำ
            </p>
          </div>
        </div>

        <h2 className="mt-8 text-lg font-semibold text-foreground">พื้นที่เสี่ยงภัยขณะนี้ ({active.length})</h2>
        <div className="mt-3 space-y-3">
          {active.map((loc) => {
            const emojiSrc = riskEmojiImage[loc.riskLevel];
            return (
              <div key={loc.id} className="flex items-center gap-3">
                {emojiSrc && (
                  <img
                    src={emojiSrc}
                    alt={loc.riskLevel}
                    className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20"
                  />
                )}
                <Card
                  className="flex-1 border-l-4"
                  style={{ borderLeftColor: loc.riskLevel === "critical" ? "#dc2626" : "#f97316" }}
                >
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <RiskBadge level={loc.riskLevel} />
                        <div className="mt-2 text-lg font-semibold text-foreground">{loc.name}</div>
                        <div className="text-sm text-muted-foreground">{loc.subdistrict}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">คะแนนความเสี่ยง</div>
                        <div className="text-3xl font-bold text-foreground">{loc.riskScore}</div>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs sm:grid-cols-4">
                      <Metric label="ปริมาณฝน 24 ชม." value={`${loc.rainfall} มม.`} />
                      <Metric label="ความชื้นดิน" value={`${loc.soilMoisture}%`} />
                      <Metric label="ความชัน" value={`${loc.slope}°`} />
                      <Metric label="ความเชื่อมั่น AI" value={`${loc.confidence}%`} />
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>

        <h2 className="mt-10 text-lg font-semibold text-foreground">ประวัติการแจ้งเตือน</h2>
        <div className="mt-3 overflow-hidden rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">รหัส</th>
                <th className="px-4 py-3 text-left">สถานที่</th>
                <th className="px-4 py-3 text-left">ระดับ</th>
                <th className="px-4 py-3 text-right">คะแนน</th>
                <th className="hidden px-4 py-3 text-left sm:table-cell">เวลา</th>
              </tr>
            </thead>
            <tbody>
              {alertHistory.map((a) => (
                <tr key={a.id} className="border-t border-border">
                  <td className="px-4 py-3 font-mono text-xs">{a.id}</td>
                  <td className="px-4 py-3">{a.location}</td>
                  <td className="px-4 py-3"><RiskBadge level={a.level} /></td>
                  <td className="px-4 py-3 text-right font-semibold">{a.score}</td>
                  <td className="hidden px-4 py-3 text-xs text-muted-foreground sm:table-cell">
                    {formatThaiDateTime(a.time)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PublicLayout>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-semibold text-foreground">{value}</div>
    </div>
  );
}
