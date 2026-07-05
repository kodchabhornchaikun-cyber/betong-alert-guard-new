import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppLayout } from "@/components/app-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RiskBadge } from "@/components/risk-badge";
import { Satellite3D } from "@/components/satellite-3d";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  MapPin,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Droplets,
  CloudRain,
  Wifi,
  Clock,
  RefreshCw,
} from "lucide-react";
import { rainfallSeries, formatRelativeThai, formatThaiDateTime } from "@/lib/mock-data";
import { fetchLocations, runSatelliteSimulation } from "@/lib/queries";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "แดชบอร์ด — ระบบเตือนภัยดินถล่ม" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data: locations = [], isLoading } = useQuery({ queryKey: ["locations"], queryFn: fetchLocations });
  const queryClient = useQueryClient();
  const simulate = useMutation({
    mutationFn: runSatelliteSimulation,
    onSuccess: (result) => {
      toast.success(`จำลองข้อมูลดาวเทียมสำเร็จ — อัปเดต ${result.updated} จุดตรวจ`);
      queryClient.invalidateQueries({ queryKey: ["locations"] });
    },
    onError: () => toast.error("จำลองข้อมูลดาวเทียมไม่สำเร็จ"),
  });

  if (isLoading || locations.length === 0) {
    return (
      <AppLayout title="แดชบอร์ดภาพรวม">
        <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
          กำลังโหลดข้อมูล...
        </div>
      </AppLayout>
    );
  }

  const total = locations.length;
  const critical = locations.filter((l) => l.riskLevel === "critical").length;
  const warning = locations.filter((l) => l.riskLevel === "warning").length;
  const safe = locations.filter((l) => l.riskLevel === "safe" || l.riskLevel === "watch").length;
  const avgMoisture = Math.round(locations.reduce((s, l) => s + l.soilMoisture, 0) / total);
  const totalRain = Math.round(locations.reduce((s, l) => s + l.rainfall, 0) * 10) / 10;
  const latest = [...locations].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];

  const barData = locations.map((l) => ({ name: l.id, score: l.riskScore, level: l.riskLevel }));

  return (
    <AppLayout title="แดชบอร์ดภาพรวม">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={MapPin} label="พื้นที่เฝ้าระวังทั้งหมด" value={total} sub="จุดตรวจ" tone="text-primary" />
        <Kpi icon={ShieldAlert} label="พื้นที่วิกฤต" value={critical} sub="ต้องอพยพทันที" tone="text-critical" />
        <Kpi icon={AlertTriangle} label="พื้นที่เตือนภัย" value={warning} sub="เฝ้าระวังใกล้ชิด" tone="text-warning" />
        <Kpi icon={ShieldCheck} label="พื้นที่ปลอดภัย" value={safe} sub="สถานะปกติ" tone="text-safe" />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={Droplets} label="ความชื้นดินเฉลี่ย" value={`${avgMoisture}%`} sub="ทุกจุดตรวจ" tone="text-accent" />
        <Kpi icon={CloudRain} label="ปริมาณฝนรวม 24 ชม." value={`${totalRain} มม.`} sub="ทุกจุดตรวจ" tone="text-primary" />
        <Kpi icon={Wifi} label="สถานะระบบ" value="ออนไลน์" sub="เชื่อมต่อดาวเทียมปกติ" tone="text-safe" />
        <Kpi icon={Clock} label="อัปเดตล่าสุด" value={formatRelativeThai(latest.updatedAt)} sub={formatThaiDateTime(latest.updatedAt)} tone="text-foreground" />
      </div>

      <Card className="mt-6">
        <CardContent className="grid gap-4 p-5 md:grid-cols-[220px_1fr] md:items-center">
          <Satellite3D className="h-48 w-full overflow-hidden rounded-lg bg-[linear-gradient(180deg,#0f172a_0%,#1e293b_100%)]" />
          <div>
            <h3 className="font-semibold text-foreground">ดาวเทียมจำลอง — Sentinel-1/2</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              จำลองรอบสแกนดาวเทียมใหม่ โดยสุ่มค่าความชัน ปริมาณฝน NDVI NDMI และความชื้นดินจากชุดข้อมูลฝึกโมเดล 1,000 จุด
              แล้วอัปเดตเข้าทุกจุดตรวจทันที
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button onClick={() => simulate.mutate()} disabled={simulate.isPending}>
                <RefreshCw className={`mr-2 h-4 w-4 ${simulate.isPending ? "animate-spin" : ""}`} />
                จำลองข้อมูลดาวเทียมรอบใหม่
              </Button>
              <span className="text-xs text-muted-foreground">อัปเดตล่าสุด: {formatRelativeThai(latest.updatedAt)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold text-foreground">ปริมาณฝนและความชื้นดิน 24 ชั่วโมง</h3>
              <span className="text-xs text-muted-foreground">ค่าเฉลี่ยพื้นที่เบตง</span>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={rainfallSeries}>
                  <defs>
                    <linearGradient id="cr" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="cm" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="time" stroke="var(--color-muted-foreground)" fontSize={11} />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-card)",
                      border: "1px solid var(--color-border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Area type="monotone" dataKey="rainfall" stroke="var(--color-primary)" fill="url(#cr)" name="ฝน (มม.)" />
                  <Area type="monotone" dataKey="moisture" stroke="var(--color-accent)" fill="url(#cm)" name="ความชื้น (%)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="mb-3 font-semibold text-foreground">การทำนายล่าสุดของ AI</h3>
            <div className="rounded-lg border border-critical/30 bg-critical/5 p-4">
              <RiskBadge level={latest.riskLevel} />
              <div className="mt-2 text-lg font-semibold text-foreground">{latest.name}</div>
              <div className="text-xs text-muted-foreground">{latest.subdistrict}</div>
              <div className="mt-3 flex items-baseline gap-2">
                <div className="text-4xl font-bold text-foreground">{latest.riskScore}</div>
                <div className="text-xs text-muted-foreground">คะแนน / 100</div>
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                ความเชื่อมั่น <b className="text-foreground">{latest.confidence}%</b>
              </div>
              <div className="mt-3 border-t border-border pt-3 text-[11px] text-muted-foreground">
                {formatThaiDateTime(latest.updatedAt)}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardContent className="p-5">
          <h3 className="mb-3 font-semibold text-foreground">คะแนนความเสี่ยงแต่ละจุดตรวจ</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" stroke="var(--color-muted-foreground)" fontSize={11} />
                <YAxis stroke="var(--color-muted-foreground)" fontSize={11} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-card)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="score" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </AppLayout>
  );
}

function Kpi({ icon: Icon, label, value, sub, tone }: any) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className={`mt-1 text-2xl font-bold ${tone}`}>{value}</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">{sub}</div>
          </div>
          <div className={`flex h-9 w-9 items-center justify-center rounded-lg bg-muted ${tone}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
