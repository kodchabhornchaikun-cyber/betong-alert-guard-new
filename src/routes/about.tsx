import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/public-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Satellite, Brain, Database, Users } from "lucide-react";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "เกี่ยวกับโครงการ — ระบบเตือนภัยดินถล่มเบตง" }] }),
  component: About,
});

function About() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">เกี่ยวกับโครงการ</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          ระบบเตือนภัยดินถล่มด้วยปัญญาประดิษฐ์ พื้นที่อำเภอเบตง จังหวัดยะลา
        </p>

        <Card className="mt-6">
          <CardContent className="space-y-4 p-6 text-sm text-muted-foreground">
            <p>
              อำเภอเบตง จังหวัดยะลา เป็นพื้นที่ภูเขาสูงมีความชันมาก
              และได้รับผลกระทบจากฝนตกหนักในฤดูมรสุมอย่างต่อเนื่อง
              ทำให้เกิดเหตุการณ์ดินถล่มซ้ำในหลายพื้นที่
              โครงการนี้จัดตั้งขึ้นเพื่อลดความสูญเสียในชีวิตและทรัพย์สินของประชาชน
              โดยใช้เทคโนโลยีสารสนเทศภูมิศาสตร์ ข้อมูลดาวเทียม
              และปัญญาประดิษฐ์ในการประเมินความเสี่ยงล่วงหน้า
            </p>
            <p>
              ระบบเชื่อมต่อกับข้อมูลดาวเทียม Sentinel-1 (ความชื้นดิน),
              Sentinel-2 (ดัชนีพืชพรรณ NDVI และดัชนีความชื้น NDMI),
              แบบจำลอง DEM (ความชัน) และข้อมูลปริมาณน้ำฝน
              จากนั้นส่งข้อมูลเข้าสู่แบบจำลอง AI ที่ผ่านการฝึกฝนโดยทีมวิจัย
              เพื่อคำนวณคะแนนความเสี่ยงและระดับการเตือนภัย
            </p>
          </CardContent>
        </Card>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Info icon={Satellite} title="ข้อมูลดาวเทียม" desc="Sentinel-1, Sentinel-2 และ DEM จากแหล่งข้อมูลเปิด" />
          <Info icon={Brain} title="แบบจำลอง AI" desc="แบบจำลองที่ผ่านการฝึกฝนโดยทีมวิจัยของโครงการ" />
          <Info icon={Database} title="ฐานข้อมูล PostgreSQL" desc="จัดเก็บประวัติการทำนายและการแจ้งเตือน" />
          <Info icon={Users} title="ผู้ใช้งานหลากหลาย" desc="ประชาชนทั่วไป เจ้าหน้าที่ และผู้ดูแลระบบ" />
        </div>
      </div>
    </PublicLayout>
  );
}

function Info({ icon: Icon, title, desc }: { icon: typeof Satellite; title: string; desc: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </div>
        <div className="mt-3 font-semibold text-foreground">{title}</div>
        <div className="mt-1 text-xs text-muted-foreground">{desc}</div>
      </CardContent>
    </Card>
  );
}
