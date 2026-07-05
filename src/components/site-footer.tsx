import { Phone, Mail, MapPin } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 bg-muted/30">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <div className="text-sm font-semibold text-foreground">
            ระบบเตือนภัยดินถล่มด้วย AI
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            ระบบติดตามและแจ้งเตือนภัยดินถล่มพื้นที่อำเภอเบตง จังหวัดยะลา
            ใช้ข้อมูลดาวเทียมและปัญญาประดิษฐ์ในการประเมินความเสี่ยง
          </p>
        </div>
        <div>
          <div className="text-sm font-semibold text-foreground">เบอร์ฉุกเฉิน</div>
          <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
            <li className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5" /> สายด่วนสาธารณภัย 1784
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5" /> ปภ. เบตง 073-234567
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5" /> เหตุด่วน 191
            </li>
          </ul>
        </div>
        <div>
          <div className="text-sm font-semibold text-foreground">ติดต่อโครงการ</div>
          <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5" /> ที่ว่าการอำเภอเบตง จังหวัดยะลา 95110
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5" /> landslide-betong@example.go.th
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/60 py-4 text-center text-xs text-muted-foreground">
        © 2568 ระบบเตือนภัยดินถล่ม อำเภอเบตง · พัฒนาโดยความร่วมมือหน่วยงานภาครัฐ
      </div>
    </footer>
  );
}
