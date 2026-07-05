import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/app-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatThaiDateTime, riskLabel, type RiskLevel } from "@/lib/mock-data";
import { fetchLocations } from "@/lib/queries";
import { RiskBadge } from "@/components/risk-badge";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/history")({
  head: () => ({ meta: [{ title: "ประวัติการทำนาย" }] }),
  component: History,
});

function History() {
  const { data: locations = [] } = useQuery({ queryKey: ["locations"], queryFn: fetchLocations });
  const [q, setQ] = useState("");
  const [level, setLevel] = useState<string>("all");

  // Build synthetic history from locations until real time-series readings exist
  const history = useMemo(
    () =>
      locations.flatMap((l, i) =>
        Array.from({ length: 5 }).map((_, j) => ({
          id: `${l.id}-${i}${j}`,
          location: l.name,
          subdistrict: l.subdistrict,
          riskScore: Math.max(0, Math.min(100, l.riskScore + (Math.random() - 0.5) * 20)),
          riskLevel: l.riskLevel,
          rainfall: Math.round(l.rainfall + (Math.random() - 0.5) * 30),
          soilMoisture: Math.round(l.soilMoisture + (Math.random() - 0.5) * 15),
          time: new Date(Date.now() - (j + 1) * 3600 * 1000 * (i + 1)).toISOString(),
        })),
      ),
    [locations],
  );

  const filtered = useMemo(
    () =>
      history.filter(
        (h) =>
          (!q || h.location.includes(q) || h.subdistrict.includes(q)) &&
          (level === "all" || h.riskLevel === level),
      ),
    [history, q, level],
  );

  return (
    <AppLayout title="ประวัติการทำนาย">
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="ค้นหาสถานที่..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>
            <div className="flex flex-wrap gap-2">
              {(["all", "critical", "warning", "watch", "safe"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setLevel(k)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                    level === k
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-secondary"
                  }`}
                >
                  {k === "all" ? "ทั้งหมด" : riskLabel[k as RiskLevel]}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm">ส่งออก CSV</Button>
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">วันที่/เวลา</th>
                  <th className="px-3 py-2 text-left">สถานที่</th>
                  <th className="px-3 py-2 text-left">ตำบล</th>
                  <th className="px-3 py-2 text-right">คะแนน</th>
                  <th className="px-3 py-2 text-left">ระดับ</th>
                  <th className="px-3 py-2 text-right">ฝน (มม.)</th>
                  <th className="px-3 py-2 text-right">ความชื้น (%)</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 30).map((h) => (
                  <tr key={h.id} className="border-t border-border">
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{formatThaiDateTime(h.time)}</td>
                    <td className="px-3 py-2 font-medium">{h.location}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{h.subdistrict}</td>
                    <td className="px-3 py-2 text-right font-semibold">{Math.round(h.riskScore)}</td>
                    <td className="px-3 py-2"><RiskBadge level={h.riskLevel} /></td>
                    <td className="px-3 py-2 text-right">{h.rainfall}</td>
                    <td className="px-3 py-2 text-right">{h.soilMoisture}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="text-xs text-muted-foreground">
            แสดง {Math.min(30, filtered.length)} จากทั้งหมด {filtered.length} รายการ
          </div>
        </CardContent>
      </Card>
    </AppLayout>
  );
}
