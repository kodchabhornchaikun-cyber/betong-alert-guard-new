import { useEffect, useState } from "react";
import { LocateFixed, Loader2, MapPinOff } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RiskBadge } from "@/components/risk-badge";
import { useGeolocation, type GeoPosition } from "@/hooks/use-geolocation";
import { findNearestLocation, formatDistance, isWithinBounds } from "@/lib/geo";
import { betongBounds } from "@/lib/betong-boundary";
import { reverseGeocode } from "@/lib/reverse-geocode";
import type { Location } from "@/lib/mock-data";

export function NearbyRiskAlert({
  locations,
  onPosition,
  autoRequest = false,
}: {
  locations: Location[];
  onPosition?: (position: GeoPosition | null) => void;
  autoRequest?: boolean;
}) {
  const { status, position, error, request } = useGeolocation();
  const [address, setAddress] = useState<string | null>(null);

  useEffect(() => {
    onPosition?.(position);
  }, [position, onPosition]);

  useEffect(() => {
    if (autoRequest) request();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRequest]);

  useEffect(() => {
    if (!position) {
      setAddress(null);
      return;
    }
    const controller = new AbortController();
    setAddress(null);
    reverseGeocode(position.lat, position.lng, controller.signal)
      .then(setAddress)
      .catch(() => {});
    return () => controller.abort();
  }, [position]);

  if (status === "idle") {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <LocateFixed className="h-4 w-4 shrink-0" />
            แชร์ตำแหน่งของคุณเพื่อดูจุดเสี่ยงดินถล่มที่ใกล้ที่สุด
          </div>
          <Button size="sm" onClick={request}>
            ใช้ตำแหน่งของฉัน
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (status === "loading") {
    return (
      <Card className="border-dashed">
        <CardContent className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          กำลังค้นหาตำแหน่งของคุณ...
        </CardContent>
      </Card>
    );
  }

  if (status === "error") {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPinOff className="h-4 w-4 shrink-0" />
            {error}
          </div>
          <Button size="sm" variant="outline" onClick={request}>
            ลองอีกครั้ง
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!position) return null;

  const nearest = locations.length > 0 ? findNearestLocation(locations, position.lat, position.lng) : null;
  const withinBetong = isWithinBounds(position.lat, position.lng, betongBounds);

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="flex items-center gap-1.5 text-sm text-foreground">
            <LocateFixed className="h-3.5 w-3.5 shrink-0 text-primary" />
            คุณอยู่ที่:{" "}
            <span className="font-semibold">
              {address ?? `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`}
            </span>
          </div>
          {!withinBetong && (
            <div className="mt-1 text-[11px] font-medium text-muted-foreground">
              ตำแหน่งของคุณอยู่นอกเขตอำเภอเบตง — แสดงจุดเฝ้าระวังที่ใกล้ที่สุด
            </div>
          )}
          {nearest && (
            <div className="mt-1 text-sm text-muted-foreground">
              จุดเฝ้าระวังใกล้คุณที่สุด: <span className="font-semibold text-foreground">{nearest.location.name}</span>{" "}
              ({nearest.location.subdistrict}) ห่างประมาณ {formatDistance(nearest.distanceM)}
            </div>
          )}
        </div>
        {nearest && <RiskBadge level={nearest.location.riskLevel} />}
      </CardContent>
    </Card>
  );
}
