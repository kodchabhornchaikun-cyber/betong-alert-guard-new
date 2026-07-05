import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/app-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { formatThaiDateTime } from "@/lib/mock-data";
import { fetchAlerts, fetchNotificationSettings, saveNotificationSettings, previewLineBroadcast } from "@/lib/queries";
import { RiskBadge } from "@/components/risk-badge";
import { MessageSquare, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/line-oa")({
  head: () => ({ meta: [{ title: "จัดการ LINE OA" }] }),
  component: LineOA,
});

function LineOA() {
  const queryClient = useQueryClient();
  const { data: alertHistory = [] } = useQuery({ queryKey: ["alerts"], queryFn: fetchAlerts });
  const { data: settings } = useQuery({ queryKey: ["notification-settings"], queryFn: fetchNotificationSettings });

  const [threshold, setThreshold] = useState([70]);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    if (settings) {
      setThreshold([settings.threshold]);
      setEnabled(settings.enabled);
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: () => saveNotificationSettings({ enabled, threshold: threshold[0] }),
    onSuccess: () => {
      toast.success("บันทึกการตั้งค่าเรียบร้อย");
      queryClient.invalidateQueries({ queryKey: ["notification-settings"] });
    },
    onError: () => toast.error("บันทึกการตั้งค่าไม่สำเร็จ"),
  });

  const previewMutation = useMutation({
    mutationFn: previewLineBroadcast,
    onSuccess: (result) => {
      if (!result.text) {
        toast.info(`ขณะนี้ไม่มีจุดใดเกินเกณฑ์แจ้งเตือน (คะแนนสูงสุด ${result.score}/100 ที่ ${result.location})`);
      }
    },
    onError: () => toast.error("ดึงตัวอย่างข้อความไม่สำเร็จ"),
  });

  return (
    <AppLayout title="จัดการ LINE Official Account">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-5 p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">การแจ้งเตือนอัตโนมัติ</h3>
                <p className="text-xs text-muted-foreground">
                  ระบบเช็กความเสี่ยงทุก 15 นาที และบรอดแคสต์ LINE ไปยังผู้ที่แอด OA ไว้ทุกคนโดยอัตโนมัติ
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border border-border p-3">
              <div>
                <div className="text-sm font-medium">เปิดการแจ้งเตือนอัตโนมัติ</div>
                <div className="text-xs text-muted-foreground">
                  ส่งข้อความเมื่อคะแนนความเสี่ยงเกินเกณฑ์
                </div>
              </div>
              <Switch checked={enabled} onCheckedChange={setEnabled} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium">เกณฑ์คะแนนความเสี่ยง</div>
                <span className="text-lg font-bold text-primary">{threshold[0]}</span>
              </div>
              <Slider value={threshold} onValueChange={setThreshold} min={0} max={100} step={5} />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>0 (ปลอดภัย)</span><span>50</span><span>100 (วิกฤต)</span>
              </div>
            </div>

            <Button className="w-full" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              บันทึกการตั้งค่า
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5">
            <h3 className="font-semibold text-foreground">ทดสอบการส่งข้อความ</h3>
            <p className="text-xs text-muted-foreground">
              พรีวิวข้อความจากข้อมูลความเสี่ยงจริงล่าสุด — ไม่ส่งบรอดแคสต์จริงไปยังผู้ใช้ LINE
            </p>
            <div className="rounded-md border border-border bg-muted/40 p-4 text-xs">
              <div className="font-medium text-foreground">ตัวอย่างข้อความ</div>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-muted-foreground">
                {previewMutation.isPending
                  ? "กำลังดึงข้อมูลล่าสุด..."
                  : previewMutation.data
                    ? (previewMutation.data.text ??
                      `ขณะนี้ไม่มีจุดใดเกินเกณฑ์แจ้งเตือน (คะแนนสูงสุด ${previewMutation.data.score}/100 ที่ ${previewMutation.data.location})`)
                    : "กดปุ่มด้านล่างเพื่อดูตัวอย่างข้อความจากข้อมูลจริง"}
              </pre>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => previewMutation.mutate()}
              disabled={previewMutation.isPending}
            >
              <Send className="mr-2 h-4 w-4" /> พรีวิวข้อความทดสอบ
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardContent className="p-5">
          <h3 className="mb-3 font-semibold text-foreground">ประวัติการส่งแจ้งเตือน</h3>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">รหัส</th>
                  <th className="px-3 py-2 text-left">สถานที่</th>
                  <th className="px-3 py-2 text-left">ระดับ</th>
                  <th className="px-3 py-2 text-right">คะแนน</th>
                  <th className="px-3 py-2 text-left">เวลา</th>
                  <th className="px-3 py-2 text-left">สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {alertHistory.map((a) => (
                  <tr key={a.id} className="border-t border-border">
                    <td className="px-3 py-2 font-mono text-xs">{a.id}</td>
                    <td className="px-3 py-2">{a.location}</td>
                    <td className="px-3 py-2"><RiskBadge level={a.level} /></td>
                    <td className="px-3 py-2 text-right font-semibold">{a.score}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{formatThaiDateTime(a.time)}</td>
                    <td className="px-3 py-2 text-xs text-safe">✓ {a.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </AppLayout>
  );
}
