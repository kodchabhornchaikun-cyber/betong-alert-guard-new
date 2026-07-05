import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/public-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Mail, MapPin, Phone } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

export const Route = createFileRoute("/contact")({
  head: () => ({ meta: [{ title: "ติดต่อ — ระบบเตือนภัยดินถล่มเบตง" }] }),
  component: Contact,
});

function Contact() {
  const [sending, setSending] = useState(false);
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setTimeout(() => {
      setSending(false);
      toast.success("ส่งข้อความเรียบร้อย เจ้าหน้าที่จะติดต่อกลับโดยเร็ว");
      (e.target as HTMLFormElement).reset();
    }, 800);
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">ติดต่อโครงการ</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          สอบถามข้อมูลเพิ่มเติมหรือแจ้งเหตุดินถล่มในพื้นที่
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
          <Card>
            <CardContent className="p-6">
              <form className="space-y-4" onSubmit={onSubmit}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="name">ชื่อ-นามสกุล</Label>
                    <Input id="name" required maxLength={100} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">เบอร์โทรศัพท์</Label>
                    <Input id="phone" required maxLength={20} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">อีเมล</Label>
                  <Input id="email" type="email" required maxLength={255} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="subject">หัวข้อ</Label>
                  <Input id="subject" required maxLength={150} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="message">ข้อความ</Label>
                  <Textarea id="message" required rows={5} maxLength={1000} />
                </div>
                <Button type="submit" disabled={sending} className="w-full sm:w-auto">
                  {sending ? "กำลังส่ง..." : "ส่งข้อความ"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <ContactItem icon={MapPin} title="ที่อยู่" content="ที่ว่าการอำเภอเบตง จังหวัดยะลา 95110" />
            <ContactItem icon={Phone} title="โทรศัพท์" content="073-234567" />
            <ContactItem icon={Mail} title="อีเมล" content="landslide-betong@example.go.th" />
            <ContactItem icon={Phone} title="สายด่วนสาธารณภัย" content="1784 (ตลอด 24 ชั่วโมง)" />
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

function ContactItem({ icon: Icon, title, content }: { icon: typeof Mail; title: string; content: string }) {
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{title}</div>
          <div className="text-sm font-medium text-foreground">{content}</div>
        </div>
      </CardContent>
    </Card>
  );
}
