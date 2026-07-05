import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PublicLayout } from "@/components/public-layout";
import { RiskMap } from "@/components/risk-map";
import { NearbyRiskAlert } from "@/components/nearby-risk-alert";
import { RiskBadge } from "@/components/risk-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertTriangle,
  ArrowRight,
  Satellite,
  Brain,
  Bell,
  Phone,
  ShieldCheck,
  MapPin,
} from "lucide-react";
import { formatRelativeThai } from "@/lib/mock-data";
import { fetchLocations } from "@/lib/queries";
import { useState } from "react";
import type { GeoPosition } from "@/hooks/use-geolocation";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const { data: locations = [] } = useQuery({ queryKey: ["locations"], queryFn: fetchLocations });
  const [userPosition, setUserPosition] = useState<GeoPosition | null>(null);
  const stats = {
    watch: locations.filter((l) => l.riskLevel === "watch").length,
    critical: locations.filter((l) => l.riskLevel === "critical").length,
    warning: locations.filter((l) => l.riskLevel === "warning").length,
    safe: locations.filter((l) => l.riskLevel === "safe").length,
  };
  const latest = [...locations].sort((a, b) => b.riskScore - a.riskScore).slice(0, 3);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[image:var(--gradient-hero)]" />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,white_0%,transparent_50%)] opacity-10" />
        <div className="mx-auto max-w-7xl px-4 py-16 text-white sm:px-6 md:py-24">
          <div className="max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs backdrop-blur">
              <ShieldCheck className="h-3.5 w-3.5" /> ระบบราชการ · ข้อมูลดาวเทียมและ AI
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
              ระบบเตือนภัยดินถล่มด้วยปัญญาประดิษฐ์
              <br />
              <span className="text-white/80">อำเภอเบตง จังหวัดยะลา</span>
            </h1>
            <p className="mt-4 max-w-2xl text-sm text-white/80 sm:text-base">
              ติดตามความเสี่ยงดินถล่มแบบเรียลไทม์ด้วยข้อมูลจากดาวเทียม Sentinel-1 / Sentinel-2 และแบบจำลอง AI
              เพื่อแจ้งเตือนล่วงหน้าและปกป้องชีวิตประชาชนในพื้นที่เสี่ยงภัย
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="secondary">
                <Link to="/map">
                  <MapPin className="mr-2 h-4 w-4" /> ดูแผนที่ความเสี่ยง
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/30 bg-white/5 text-white hover:bg-white/15 hover:text-white">
                <Link to="/warnings">
                  คำเตือนล่าสุด <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="mx-auto -mt-8 max-w-7xl px-4 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="พื้นที่เฝ้าระวัง" value={stats.watch} sub="ติดตามสถานการณ์ใกล้ชิด" color="text-watch" />
          <StatCard label="พื้นที่วิกฤต" value={stats.critical} sub="ต้องอพยพทันที" color="text-critical" />
          <StatCard label="พื้นที่เตือนภัย" value={stats.warning} sub="เตรียมพร้อมอพยพ" color="text-warning" />
          <StatCard label="พื้นที่ปลอดภัย" value={stats.safe} sub="สถานะปกติ" color="text-safe" />
        </div>
      </section>

      {/* Map preview */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <SectionHeading
          title="แผนที่ความเสี่ยงเรียลไทม์"
          subtitle="ข้อมูลจากดาวเทียมและ AI อัปเดตทุก 15 นาที"
          action={
            <Button asChild variant="outline" size="sm">
              <Link to="/map">เปิดแผนที่เต็ม <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          }
        />
        <div className="mt-4 space-y-4">
          <NearbyRiskAlert locations={locations} onPosition={setUserPosition} />
          <RiskMap locations={locations} height="h-[500px]" userPosition={userPosition} />
        </div>
      </section>

      {/* Latest warnings */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <SectionHeading title="พื้นที่ที่มีความเสี่ยงสูงสุดขณะนี้" subtitle="เรียงตามคะแนนความเสี่ยงจากมากไปน้อย" />
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {latest.map((loc) => (
            <Card key={loc.id} className="overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-muted-foreground">{loc.subdistrict}</div>
                    <div className="mt-0.5 font-semibold text-foreground">{loc.name}</div>
                  </div>
                  <RiskBadge level={loc.riskLevel} />
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <div className="text-3xl font-bold text-foreground">{loc.riskScore}</div>
                  <div className="text-xs text-muted-foreground">/ 100 คะแนน</div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                  <div>ฝน 24 ชม.: <b className="text-foreground">{loc.rainfall} มม.</b></div>
                  <div>ความชื้นดิน: <b className="text-foreground">{loc.soilMoisture}%</b></div>
                </div>
                <div className="mt-3 text-[11px] text-muted-foreground">
                  อัปเดต: {formatRelativeThai(loc.updatedAt)}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading title="ระบบทำงานอย่างไร" subtitle="4 ขั้นตอนจากดาวเทียมสู่การแจ้งเตือน" />
          <div className="mt-6 grid gap-4 md:grid-cols-4">
            <FeatureCard icon={Satellite} title="1. รับข้อมูลดาวเทียม" desc="Sentinel-1, Sentinel-2, DEM และข้อมูลฝนแบบอัตโนมัติ" />
            <FeatureCard icon={Brain} title="2. วิเคราะห์ด้วย AI" desc="แบบจำลองที่ผ่านการฝึกฝนคำนวณคะแนนความเสี่ยง 0–100" />
            <FeatureCard icon={AlertTriangle} title="3. ประเมินระดับเตือนภัย" desc="แบ่งเป็นปลอดภัย / เฝ้าระวัง / เตือนภัย / วิกฤต" />
            <FeatureCard icon={Bell} title="4. แจ้งเตือนอัตโนมัติ" desc="ส่งผ่าน LINE Official Account และเผยแพร่บนเว็บ" />
          </div>
        </div>
      </section>

      {/* Emergency */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-critical/30 bg-critical/5 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-critical/15 text-critical">
            <Phone className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-xl font-bold text-foreground">พบเหตุฉุกเฉิน โทรทันที</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            หากพบสัญญาณดินถล่ม เช่น เสียงดังผิดปกติ น้ำขุ่นข้น หรือรอยแตกร้าวบนพื้นดิน
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <EmergencyPill label="สายด่วนสาธารณภัย" number="1784" />
            <EmergencyPill label="ปภ. เบตง" number="073-234567" />
            <EmergencyPill label="เหตุด่วน" number="191" />
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

function StatCard({ label, value, sub, color }: { label: string; value: number; sub: string; color: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className={`mt-1 text-3xl font-bold ${color}`}>{value}</div>
        <div className="mt-1 text-xs text-muted-foreground">{sub}</div>
      </CardContent>
    </Card>
  );
}

function SectionHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold text-foreground sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function FeatureCard({ icon: Icon, title, desc }: { icon: typeof Satellite; title: string; desc: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="mt-3 font-semibold text-foreground">{title}</div>
        <div className="mt-1 text-xs text-muted-foreground">{desc}</div>
      </CardContent>
    </Card>
  );
}

function EmergencyPill({ label, number }: { label: string; number: string }) {
  return (
    <a
      href={`tel:${number.replace(/[^0-9]/g, "")}`}
      className="flex items-center gap-3 rounded-full border border-critical/30 bg-background px-4 py-2 text-sm font-medium text-foreground shadow-sm transition hover:bg-critical/10"
    >
      <span className="text-muted-foreground">{label}</span>
      <span className="text-base font-bold text-critical">{number}</span>
    </a>
  );
}
