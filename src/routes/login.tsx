import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { login } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Mountain, ArrowLeft } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "เข้าสู่ระบบเจ้าหน้าที่" }] }),
  component: Login,
});

function Login() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      const user = login(username, password);
      setLoading(false);
      if (user) {
        toast.success(`ยินดีต้อนรับ ${user.displayName}`);
        router.navigate({ to: "/dashboard" });
      } else {
        toast.error("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
      }
    }, 400);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[image:var(--gradient-hero)] p-4">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-white/80 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> กลับหน้าหลัก
        </Link>
        <Card className="border-0 shadow-2xl">
          <CardContent className="p-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Mountain className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-xl font-bold text-foreground">เข้าสู่ระบบเจ้าหน้าที่</h1>
              <p className="mt-1 text-xs text-muted-foreground">
                ระบบเตือนภัยดินถล่ม อำเภอเบตง จังหวัดยะลา
              </p>
            </div>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="u">ชื่อผู้ใช้</Label>
                <Input id="u" value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p">รหัสผ่าน</Label>
                <Input id="p" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
              </Button>
            </form>
            <div className="mt-6 rounded-md border border-dashed border-border bg-muted/50 p-3 text-xs text-muted-foreground">
              <div className="font-semibold text-foreground">บัญชีทดสอบ</div>
              <div className="mt-1">เจ้าหน้าที่: <code>officer</code> / <code>officer123</code></div>
              <div>ผู้ดูแลระบบ: <code>admin</code> / <code>admin123</code></div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
