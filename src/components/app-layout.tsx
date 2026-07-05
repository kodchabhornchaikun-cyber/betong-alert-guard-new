import { useEffect, type ReactNode } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Map as MapIcon,
  History,
  FileBarChart,
  MessageSquare,
  Users,
  Settings,
  LogOut,
  Mountain,
  Activity,
} from "lucide-react";
import { useAuth, type Role } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
}

const navItems: NavItem[] = [
  { to: "/dashboard", label: "แดชบอร์ด", icon: LayoutDashboard, roles: ["officer", "admin"] },
  { to: "/monitoring", label: "แผนที่เฝ้าระวังสด", icon: MapIcon, roles: ["officer", "admin"] },
  { to: "/history", label: "ประวัติการทำนาย", icon: History, roles: ["officer", "admin"] },
  { to: "/reports", label: "รายงาน", icon: FileBarChart, roles: ["officer", "admin"] },
  { to: "/line-oa", label: "จัดการ LINE OA", icon: MessageSquare, roles: ["officer", "admin"] },
  { to: "/admin/users", label: "จัดการผู้ใช้", icon: Users, roles: ["admin"] },
  { to: "/admin/settings", label: "ตั้งค่าระบบ", icon: Settings, roles: ["admin"] },
];

export function AppLayout({ children, title, requiredRole = "officer" }: { children: ReactNode; title: string; requiredRole?: Role }) {
  const { user, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user === null) {
      // still loading OR unauthenticated. Give it a tick then redirect.
      const t = setTimeout(() => {
        if (!user) router.navigate({ to: "/login" });
      }, 100);
      return () => clearTimeout(t);
    }
    if (requiredRole === "admin" && user && user.role !== "admin") {
      router.navigate({ to: "/dashboard" });
    }
  }, [user, router, requiredRole]);

  const items = navItems.filter((i) => (user ? i.roles.includes(user.role) : false));

  const handleLogout = () => {
    logout();
    router.navigate({ to: "/" });
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
        <Link to="/dashboard" className="flex items-center gap-2.5 border-b border-sidebar-border px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Mountain className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight">ระบบเตือนภัยดินถล่ม</div>
            <div className="text-[11px] leading-tight text-sidebar-foreground/60">อำเภอเบตง จ.ยะลา</div>
          </div>
        </Link>

        <nav className="flex-1 space-y-1 p-3">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-white/5 hover:text-sidebar-foreground",
                )}
                activeProps={{ className: "bg-primary/20 text-sidebar-foreground font-medium" }}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <div className="mb-2 rounded-md bg-white/5 px-3 py-2 text-xs">
            <div className="font-medium text-sidebar-foreground">{user?.displayName ?? "ไม่ระบุ"}</div>
            <div className="text-sidebar-foreground/60">
              {user?.role === "admin" ? "ผู้ดูแลระบบ" : "เจ้าหน้าที่"}
            </div>
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start text-sidebar-foreground/80 hover:bg-white/5 hover:text-sidebar-foreground" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" /> ออกจากระบบ
          </Button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/80 px-4 backdrop-blur-xl sm:px-6">
          <div>
            <h1 className="text-lg font-semibold text-foreground">{title}</h1>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Activity className="h-3 w-3 text-safe" />
              ระบบออนไลน์ · อัปเดตทุก 15 นาที
            </div>
          </div>
          <Link to="/" className="text-xs text-muted-foreground hover:text-foreground">
            ← กลับหน้าสาธารณะ
          </Link>
        </header>
        <div className="flex-1 p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
