import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/app-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlus, KeyRound, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/admin/users")({
  head: () => ({ meta: [{ title: "จัดการผู้ใช้" }] }),
  component: AdminUsers,
});

interface Officer {
  id: string;
  username: string;
  displayName: string;
  role: string;
  status: string;
  lastLogin: string;
}

const initial: Officer[] = [
  { id: "U-001", username: "admin", displayName: "ผู้ดูแลระบบ", role: "ผู้ดูแลระบบ", status: "ใช้งาน", lastLogin: "วันนี้ 09:12 น." },
  { id: "U-002", username: "officer", displayName: "สมชาย ใจดี", role: "เจ้าหน้าที่", status: "ใช้งาน", lastLogin: "วันนี้ 08:45 น." },
  { id: "U-003", username: "somsak", displayName: "สมศักดิ์ รักษ์ภูเขา", role: "เจ้าหน้าที่", status: "ใช้งาน", lastLogin: "เมื่อวาน 16:20 น." },
  { id: "U-004", username: "narin", displayName: "นรินทร์ วงศ์เบตง", role: "เจ้าหน้าที่", status: "ระงับ", lastLogin: "3 วันที่แล้ว" },
];

function AdminUsers() {
  const [users, setUsers] = useState(initial);

  return (
    <AppLayout title="จัดการผู้ใช้งาน" requiredRole="admin">
      <Card>
        <CardContent className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-foreground">รายชื่อเจ้าหน้าที่</h3>
              <p className="text-xs text-muted-foreground">รวม {users.length} คน</p>
            </div>
            <Dialog>
              <DialogTrigger asChild>
                <Button size="sm"><UserPlus className="mr-2 h-4 w-4" /> เพิ่มเจ้าหน้าที่</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>เพิ่มบัญชีเจ้าหน้าที่ใหม่</DialogTitle>
                </DialogHeader>
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const nu: Officer = {
                      id: `U-00${users.length + 1}`,
                      username: String(f.get("username")),
                      displayName: String(f.get("displayName")),
                      role: "เจ้าหน้าที่",
                      status: "ใช้งาน",
                      lastLogin: "-",
                    };
                    setUsers([...users, nu]);
                    toast.success("เพิ่มบัญชีเรียบร้อย");
                    (e.target as HTMLFormElement).reset();
                  }}
                >
                  <div className="space-y-1.5">
                    <Label>ชื่อ-นามสกุล</Label>
                    <Input name="displayName" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>ชื่อผู้ใช้</Label>
                    <Input name="username" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>รหัสผ่านเริ่มต้น</Label>
                    <Input type="password" required />
                  </div>
                  <Button type="submit" className="w-full">บันทึก</Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">รหัส</th>
                  <th className="px-3 py-2 text-left">ชื่อ</th>
                  <th className="px-3 py-2 text-left">ผู้ใช้</th>
                  <th className="px-3 py-2 text-left">บทบาท</th>
                  <th className="px-3 py-2 text-left">สถานะ</th>
                  <th className="px-3 py-2 text-left">เข้าใช้ล่าสุด</th>
                  <th className="px-3 py-2 text-right">การจัดการ</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-border">
                    <td className="px-3 py-2 font-mono text-xs">{u.id}</td>
                    <td className="px-3 py-2 font-medium">{u.displayName}</td>
                    <td className="px-3 py-2">{u.username}</td>
                    <td className="px-3 py-2 text-xs">{u.role}</td>
                    <td className="px-3 py-2 text-xs">
                      <span className={u.status === "ใช้งาน" ? "text-safe" : "text-destructive"}>
                        {u.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{u.lastLogin}</td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => toast.success(`รีเซ็ตรหัสผ่านของ ${u.displayName}`)}>
                          <KeyRound className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" className="text-destructive"
                          onClick={() => { setUsers(users.filter((x) => x.id !== u.id)); toast.success("ลบบัญชีเรียบร้อย"); }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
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
