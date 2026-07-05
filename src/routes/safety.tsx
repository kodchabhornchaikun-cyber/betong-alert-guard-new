import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/public-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldCheck, AlertTriangle, Home, Radio, Package, Route as RouteIcon, MapPin } from "lucide-react";

export const Route = createFileRoute("/safety")({
  head: () => ({ meta: [{ title: "คู่มือความปลอดภัย — ดินถล่ม" }] }),
  component: Safety,
});

const sections = [
  {
    icon: AlertTriangle,
    title: "สัญญาณเตือนภัยดินถล่ม",
    items: [
      "เสียงดังผิดปกติจากเนินเขา เช่น เสียงต้นไม้แตกหัก หินร่วง",
      "น้ำในลำธารเปลี่ยนเป็นสีขุ่นข้นอย่างรวดเร็ว",
      "พบรอยแตกร้าวบนพื้นดิน ถนน หรือกำแพงบ้าน",
      "น้ำผุดขึ้นจากพื้นดินในบริเวณที่ไม่เคยมี",
      "ต้นไม้เอียงผิดปกติ เสาไฟฟ้าเอน",
    ],
  },
  {
    icon: Home,
    title: "การเตรียมพร้อมก่อนเกิดเหตุ",
    items: [
      "ศึกษาแผนที่พื้นที่เสี่ยงภัยของหมู่บ้าน",
      "จัดเตรียมกระเป๋าฉุกเฉิน (ยา, น้ำ, อาหารแห้ง, ไฟฉาย)",
      "วางแผนเส้นทางอพยพและจุดรวมพลของครอบครัว",
      "ติดตามข้อมูลฝนและคำเตือนจากระบบเตือนภัยอย่างสม่ำเสมอ",
      "ลงทะเบียนรับการแจ้งเตือนผ่าน LINE Official Account",
    ],
  },
  {
    icon: RouteIcon,
    title: "การเลือกเส้นทางอพยพที่ปลอดภัย",
    items: [
      "ตรวจสอบจุดเสี่ยงล่าสุดบนทางหลวงหมายเลข 410 จาก \"แผนที่จุดเสี่ยงภัย (เรียลไทม์)\" ก่อนออกเดินทางทุกครั้ง",
      "หลีกเลี่ยงช่วงถนนที่ขึ้นเป็นสีส้ม (เตือนภัย) หรือสีแดง (วิกฤต) บนแผนที่ ให้ใช้เส้นทางเลี่ยงหรือถนนสายรองที่อยู่บนที่สูงแทน",
      "เลือกเส้นทางที่ผ่านพื้นที่โล่ง หลีกเลี่ยงเส้นทางใต้หน้าผา เชิงเขาชันสูง หรือขนานลำห้วย",
      "เตรียมเส้นทางสำรองอย่างน้อย 2 เส้นทางไปยังจุดหมายเดียวกัน เผื่อเส้นทางหลักถูกปิด",
      "ยึดประกาศจากเจ้าหน้าที่ อบต./อำเภอ หรือ LINE OA เป็นหลัก เนื่องจากสถานการณ์บนถนนเปลี่ยนแปลงได้ตลอดเวลา",
    ],
  },
  {
    icon: Radio,
    title: "เมื่อได้รับคำเตือน",
    items: [
      "อพยพออกจากพื้นที่เสี่ยงทันทีตามเส้นทางที่กำหนด",
      "หลีกเลี่ยงการเดินทางผ่านลำห้วยหรือหุบเขาแคบ",
      "อย่ากลับเข้าพื้นที่จนกว่าจะได้รับสัญญาณปลอดภัยจากเจ้าหน้าที่",
      "ช่วยเหลือผู้สูงอายุ เด็ก และผู้พิการเป็นลำดับแรก",
    ],
  },
  {
    icon: Package,
    title: "อุปกรณ์ในกระเป๋าฉุกเฉิน",
    items: [
      "น้ำดื่มสะอาดอย่างน้อย 3 ลิตรต่อคน",
      "อาหารแห้ง ยาประจำตัว และชุดปฐมพยาบาล",
      "ไฟฉาย ถ่านสำรอง วิทยุพกพา",
      "เอกสารสำคัญในถุงกันน้ำ (บัตรประชาชน, สมุดบัญชี)",
      "โทรศัพท์มือถือและแบตเตอรี่สำรอง",
    ],
  },
];

function Safety() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-safe/15 text-safe">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">คู่มือความปลอดภัยจากดินถล่ม</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              แนวทางปฏิบัติสำหรับประชาชนในพื้นที่เสี่ยงภัย
            </p>
          </div>
        </div>

        <Button asChild className="mt-4 w-full sm:w-auto">
          <Link to="/map">
            <MapPin className="mr-2 h-4 w-4" /> ดูแผนที่จุดเสี่ยงภัยก่อนเลือกเส้นทาง
          </Link>
        </Button>

        <div className="mt-8 space-y-4">
          {sections.map((s) => {
            const Icon = s.icon;
            return (
              <Card key={s.title}>
                <CardContent className="p-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h2 className="text-lg font-semibold text-foreground">{s.title}</h2>
                  </div>
                  <ul className="mt-3 space-y-2 pl-12 text-sm text-muted-foreground">
                    {s.items.map((it, i) => (
                      <li key={i} className="list-disc marker:text-primary">
                        {it}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}
