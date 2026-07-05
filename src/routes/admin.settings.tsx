import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/app-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({ meta: [{ title: "ตั้งค่าระบบ" }] }),
  component: AdminSettings,
});

function AdminSettings() {
  const [thWatch, setWatch] = useState([40]);
  const [thWarn, setWarn] = useState([60]);
  const [thCrit, setCrit] = useState([80]);

  return (
    <AppLayout title="ตั้งค่าระบบ" requiredRole="admin">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-5">
            <h3 className="font-semibold text-foreground">เกณฑ์ระดับการแจ้งเตือน</h3>
            <ThresholdRow label="เฝ้าระวัง (Watch)" value={thWatch} setValue={setWatch} color="var(--color-watch)" />
            <ThresholdRow label="เตือนภัย (Warning)" value={thWarn} setValue={setWarn} color="var(--color-warning)" />
            <ThresholdRow label="วิกฤต (Critical)" value={thCrit} setValue={setCrit} color="var(--color-critical)" />
            <Button onClick={() => toast.success("บันทึกเกณฑ์เรียบร้อย")}>บันทึก</Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5">
            <h3 className="font-semibold text-foreground">การตั้งค่าแบบจำลอง AI</h3>
            <div className="space-y-1.5">
              <Label>URL API แบบจำลอง AI</Label>
              <Input placeholder="https://ai-model.example.com/predict" />
            </div>
            <div className="space-y-1.5">
              <Label>API Key</Label>
              <Input type="password" placeholder="****************" />
            </div>
            <div className="space-y-1.5">
              <Label>ความถี่ในการดึงข้อมูล (นาที)</Label>
              <Input type="number" defaultValue={15} min={1} />
            </div>
            <Button onClick={() => toast.success("บันทึกการตั้งค่า AI เรียบร้อย")}>บันทึก</Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5">
            <h3 className="font-semibold text-foreground">API Keys ข้อมูลดาวเทียม</h3>
            <div className="space-y-1.5">
              <Label>Copernicus (Sentinel-1/2)</Label>
              <Input type="password" placeholder="****************" />
            </div>
            <div className="space-y-1.5">
              <Label>OpenWeather API (Rainfall)</Label>
              <Input type="password" placeholder="****************" />
            </div>
            <div className="space-y-1.5">
              <Label>DEM Data Source</Label>
              <Input defaultValue="SRTM 30m" />
            </div>
            <Button onClick={() => toast.success("บันทึก API Keys เรียบร้อย")}>บันทึก</Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="mb-3 font-semibold text-foreground">บันทึกกิจกรรมระบบ</h3>
            <div className="space-y-2 text-xs">
              {[
                { t: "14:32", a: "AI ทำนายรอบใหม่ 8 จุด", type: "info" },
                { t: "14:32", a: "ส่ง LINE แจ้งเตือน หมู่บ้านปิยะมิตร 1", type: "warn" },
                { t: "14:20", a: "เจ้าหน้าที่ officer เข้าสู่ระบบ", type: "info" },
                { t: "14:00", a: "ดึงข้อมูล Sentinel-2 สำเร็จ", type: "info" },
                { t: "13:45", a: "ดึงข้อมูล Sentinel-1 สำเร็จ", type: "info" },
                { t: "13:30", a: "ปรับปรุงเกณฑ์การแจ้งเตือน", type: "info" },
              ].map((l, i) => (
                <div key={i} className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2">
                  <span className="font-mono text-muted-foreground">{l.t}</span>
                  <span className={l.type === "warn" ? "text-warning" : "text-foreground"}>{l.a}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}

function ThresholdRow({ label, value, setValue, color }: { label: string; value: number[]; setValue: (v: number[]) => void; color: string }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
          {label}
        </Label>
        <span className="text-lg font-bold" style={{ color }}>{value[0]}</span>
      </div>
      <Slider value={value} onValueChange={setValue} min={0} max={100} step={5} />
    </div>
  );
}
