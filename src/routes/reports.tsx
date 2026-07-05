import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/app-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, FileSpreadsheet, FileDown, Calendar } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "รายงาน" }] }),
  component: Reports,
});

function Reports() {
  return (
    <AppLayout title="รายงานและสถิติ">
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <Card>
          <CardContent className="space-y-4 p-5">
            <h3 className="font-semibold text-foreground">สร้างรายงาน</h3>
            <div className="space-y-1.5">
              <Label>ประเภทรายงาน</Label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option>รายงานสรุปรายวัน</option>
                <option>รายงานสรุปรายสัปดาห์</option>
                <option>รายงานสรุปรายเดือน</option>
                <option>รายงานพื้นที่เสี่ยงภัย</option>
                <option>รายงานประวัติการแจ้งเตือน</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>วันที่เริ่ม</Label>
                <Input type="date" />
              </div>
              <div className="space-y-1.5">
                <Label>วันที่สิ้นสุด</Label>
                <Input type="date" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>พื้นที่</Label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option>ทั้งอำเภอเบตง</option>
                <option>ตำบลเบตง</option>
                <option>ตำบลอัยเยอร์เวง</option>
                <option>ตำบลตาเนาะแมเราะ</option>
                <option>ตำบลยะรม</option>
              </select>
            </div>
            <Button className="w-full" onClick={() => toast.success("กำลังสร้างรายงาน...")}>
              <Calendar className="mr-2 h-4 w-4" /> สร้างรายงาน
            </Button>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card>
            <CardContent className="p-5">
              <h3 className="mb-3 font-semibold text-foreground">ส่งออกข้อมูล</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <ExportBtn icon={FileSpreadsheet} label="Excel (.xlsx)" onClick={() => toast.success("กำลังส่งออก Excel")} />
                <ExportBtn icon={FileText} label="CSV (.csv)" onClick={() => toast.success("กำลังส่งออก CSV")} />
                <ExportBtn icon={FileDown} label="PDF (.pdf)" onClick={() => toast.success("กำลังส่งออก PDF")} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <h3 className="mb-3 font-semibold text-foreground">รายงานที่สร้างล่าสุด</h3>
              <div className="divide-y divide-border">
                {[
                  { name: "รายงานสรุปประจำเดือน กรกฎาคม 2569", date: "3 ก.ค. 2569" },
                  { name: "รายงานพื้นที่เสี่ยงภัย ตำบลอัยเยอร์เวง", date: "1 ก.ค. 2569" },
                  { name: "รายงานประวัติการแจ้งเตือน สัปดาห์ที่ 26", date: "30 มิ.ย. 2569" },
                ].map((r) => (
                  <div key={r.name} className="flex items-center justify-between py-3">
                    <div>
                      <div className="text-sm font-medium">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.date}</div>
                    </div>
                    <Button size="sm" variant="outline">ดาวน์โหลด</Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}

function ExportBtn({ icon: Icon, label, onClick }: { icon: any; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-2 rounded-lg border border-border bg-background p-4 text-center transition hover:bg-secondary"
    >
      <Icon className="h-6 w-6 text-primary" />
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}
