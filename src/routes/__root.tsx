import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">ไม่พบหน้าที่ต้องการ</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          หน้าที่คุณกำลังค้นหาอาจถูกย้ายหรือไม่มีอยู่ในระบบ
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            กลับหน้าหลัก
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          ไม่สามารถโหลดหน้านี้ได้
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่หรือกลับหน้าหลัก
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            ลองอีกครั้ง
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            กลับหน้าหลัก
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ระบบเตือนภัยดินถล่มด้วย AI — อำเภอเบตง จังหวัดยะลา" },
      {
        name: "description",
        content:
          "ระบบติดตามและแจ้งเตือนภัยดินถล่มด้วยปัญญาประดิษฐ์ พื้นที่อำเภอเบตง จังหวัดยะลา ใช้ข้อมูลดาวเทียม Sentinel-1, Sentinel-2 และ DEM",
      },
      { name: "author", content: "Betong Landslide Early Warning" },
      {
        property: "og:title",
        content: "ระบบเตือนภัยดินถล่มด้วย AI — อำเภอเบตง",
      },
      {
        property: "og:description",
        content: "ติดตามความเสี่ยงดินถล่มพื้นที่เบตงแบบเรียลไทม์ด้วย AI",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "ระบบเตือนภัยดินถล่มด้วย AI — อำเภอเบตง จังหวัดยะลา" },
      { name: "twitter:title", content: "ระบบเตือนภัยดินถล่มด้วย AI — อำเภอเบตง จังหวัดยะลา" },
      { name: "description", content: "ระบบติดตามและแจ้งเตือนภัยดินถล่มด้วยปัญญาประดิษฐ์ พื้นที่อำเภอเบตง จังหวัดยะลา ใช้ข้อมูลดาวเทียม Sentinel-1, Sentinel-2 และ DEM" },
      { property: "og:description", content: "ระบบติดตามและแจ้งเตือนภัยดินถล่มด้วยปัญญาประดิษฐ์ พื้นที่อำเภอเบตง จังหวัดยะลา ใช้ข้อมูลดาวเทียม Sentinel-1, Sentinel-2 และ DEM" },
      { name: "twitter:description", content: "ระบบติดตามและแจ้งเตือนภัยดินถล่มด้วยปัญญาประดิษฐ์ พื้นที่อำเภอเบตง จังหวัดยะลา ใช้ข้อมูลดาวเทียม Sentinel-1, Sentinel-2 และ DEM" },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/1c75a605-8311-44a1-9dce-4f36d3cc1a05" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/1c75a605-8311-44a1-9dce-4f36d3cc1a05" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700;800&family=Sarabun:wght@400;500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
        integrity: "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=",
        crossOrigin: "",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="th">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  );
}
