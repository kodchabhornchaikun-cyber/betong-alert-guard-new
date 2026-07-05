import { useEffect, useMemo, useState } from "react";
import type { Location, RiskLevel } from "@/lib/mock-data";
import { formatRelativeThai, riskColor, riskLabel } from "@/lib/mock-data";
import { getOverallRiskLevel } from "@/lib/risk-score";
import { betongBoundary, betongBounds } from "@/lib/betong-boundary";
import { betongRoads, riskRoadSegments } from "@/lib/betong-roads";
import { computeMockRoadRiskSegments, hasRealRoadRiskData, loadRealRoadRiskPolygons } from "@/lib/road-risk";
import type { GeoPosition } from "@/hooks/use-geolocation";

// Beyond this distance, snapping a location's risk color onto the "nearest"
// road is more misleading than helpful (e.g. a waterfall or viewpoint with no
// nearby mapped road) — fall back to a plain marker for those instead.
const MAX_ROAD_SNAP_METERS = 400;
import { RiskBadge } from "./risk-badge";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "lucide-react";

export function RiskMap({
  locations,
  overallLevel,
  height = "h-[600px]",
  userPosition,
}: {
  locations: Location[];
  overallLevel?: RiskLevel;
  height?: string;
  userPosition?: GeoPosition | null;
}) {
  const [mounted, setMounted] = useState(false);
  const [mods, setMods] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
    // Dynamically import react-leaflet only on client to avoid SSR "window is not defined"
    Promise.all([import("react-leaflet"), import("leaflet")]).then(([rl]) => {
      setMods(rl);
    });
  }, []);

  // Prefers the real per-road 100m-buffer output once src/data/road-risk.json
  // has been replaced with a real export from section 19 of
  // scripts/gee/gee_editor/betong_landslide_susceptibility_rf.js (see
  // src/data/README.md). Falls back to a client-side mock approximation until
  // then — see src/lib/road-risk.ts. Computed above the early return below so
  // hook order stays stable across renders.
  const usingRealRoadRisk = hasRealRoadRiskData();
  const realRoadRiskPolygons = useMemo(
    () => (usingRealRoadRisk ? loadRealRoadRiskPolygons() : []),
    [usingRealRoadRisk],
  );
  const mockRoadRiskSegments = useMemo(
    () => (usingRealRoadRisk ? [] : computeMockRoadRiskSegments(betongRoads, locations)),
    [locations, usingRealRoadRisk],
  );

  if (!mounted || !mods) {
    return (
      <div className={`${height} relative w-full overflow-hidden rounded-xl border border-border bg-muted`}>
        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
          กำลังโหลดแผนที่...
        </div>
      </div>
    );
  }

  const {
    MapContainer,
    TileLayer,
    WMSTileLayer,
    Polyline,
    Polygon,
    GeoJSON,
    Popup,
    Tooltip,
    LayersControl,
    LayerGroup,
    ZoomControl,
    Circle,
    CircleMarker,
  } = mods;
  const level = overallLevel ?? getOverallRiskLevel(locations);
  const critical = locations.filter((l) => l.riskLevel === "critical").length;
  const warning = locations.filter((l) => l.riskLevel === "warning").length;

  return (
    <div className={`${height} relative w-full overflow-hidden rounded-xl border border-border shadow-sm`}>
      <MapContainer
        bounds={betongBounds}
        scrollWheelZoom
        zoomControl={false}
        style={{ height: "100%", width: "100%" }}
      >
        <ZoomControl position="topright" />
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="ภาพถ่ายดาวเทียม">
            <TileLayer
              attribution="&copy; Esri"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="แผนที่ถนน">
            <TileLayer
              attribution="&copy; Esri"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="แผนที่ภูมิประเทศ">
            <TileLayer
              attribution="&copy; OpenTopoMap"
              url="https://{s}.tile.opentopomap.org/{z}/{y}/{x}.png"
            />
          </LayersControl.BaseLayer>
          <LayersControl.Overlay name="ความชื้นในดิน (SMAP 7 วัน)">
            <WMSTileLayer
              url="/api/smap-wms"
              layers="6799ace4582fb798d9a87895"
              format="image/png"
              transparent
              version="1.1.1"
              opacity={0.6}
              attribution="NASA SMAP via GISTDA"
            />
          </LayersControl.Overlay>
          <LayersControl.Overlay
            name={
              usingRealRoadRisk
                ? "ความเสี่ยงบนถนนทั้งหมด (รัศมี 100 ม.)"
                : "ความเสี่ยงบนถนนทั้งหมด (ตัวอย่าง — ยังไม่ใช่โมเดลจริง)"
            }
          >
            <LayerGroup>
              {usingRealRoadRisk
                ? realRoadRiskPolygons.map((poly, i) => (
                    <Polygon
                      key={i}
                      positions={poly.rings}
                      pathOptions={{ color: poly.color, weight: 0, fillColor: poly.color, fillOpacity: 0.45 }}
                    >
                      <Tooltip sticky>
                        <div className="font-sans text-xs">
                          <div className="font-semibold" style={{ color: poly.color }}>
                            {riskLabel[poly.riskLevel]} — {poly.riskPercent}%
                          </div>
                        </div>
                      </Tooltip>
                    </Polygon>
                  ))
                : mockRoadRiskSegments.map((segment, i) => (
                    <Polyline
                      key={i}
                      positions={segment.points}
                      pathOptions={{ color: riskColor[segment.riskLevel], weight: 4, opacity: 0.85 }}
                    >
                      <Tooltip sticky>
                        <div className="font-sans text-xs">
                          <div className="font-semibold" style={{ color: riskColor[segment.riskLevel] }}>
                            {riskLabel[segment.riskLevel]} — {segment.riskPercent}%
                          </div>
                          <div className="text-slate-500">ข้อมูลตัวอย่าง (mock) เพื่อพรีวิว ไม่ใช่ผลจากโมเดลจริง</div>
                        </div>
                      </Tooltip>
                    </Polyline>
                  ))}
            </LayerGroup>
          </LayersControl.Overlay>
        </LayersControl>

        <GeoJSON
          data={betongBoundary}
          style={{
            color: "#000000",
            weight: 2,
            fillOpacity: 0,
          }}
        >
          <Tooltip sticky>
            <div className="space-y-1 font-sans text-xs">
              <div className="font-semibold text-slate-900">อำเภอเบตง — {riskLabel[level]}</div>
              <div className="text-slate-600">วิกฤต {critical} · เตือนภัย {warning} จุด</div>
            </div>
          </Tooltip>
        </GeoJSON>

        {betongRoads.map((road, i) => (
          <Polyline
            key={i}
            positions={road.points}
            pathOptions={{ color: "#16a34a", weight: 2, opacity: 0.8 }}
          />
        ))}

        {locations.map((loc) => {
          const popup = (
            <Popup>
              <div className="min-w-[240px] space-y-2 font-sans">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{loc.name}</div>
                  <div className="text-xs text-slate-500">{loc.subdistrict}</div>
                </div>
                <div className="flex items-center justify-between">
                  <RiskBadge level={loc.riskLevel} />
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500">คะแนนความเสี่ยง</div>
                    <div className="text-lg font-bold leading-none" style={{ color: riskColor[loc.riskLevel] }}>
                      {loc.riskScore}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-200 pt-2 text-[11px] text-slate-700">
                  <div>ความชื้นดิน: <b>{loc.soilMoisture}%</b></div>
                  <div>ปริมาณฝน: <b>{loc.rainfall} มม.</b></div>
                  <div>NDVI: <b>{loc.ndvi.toFixed(2)}</b></div>
                  <div>NDMI: <b>{loc.ndmi.toFixed(2)}</b></div>
                  <div>ความชัน: <b>{loc.slope}°</b></div>
                  <div>ความเชื่อมั่น: <b>{loc.confidence}%</b></div>
                </div>
                <div className="text-[10px] text-slate-500">
                  อัปเดตล่าสุด: {formatRelativeThai(loc.updatedAt)}
                </div>
                <Button asChild size="sm" variant="outline" className="mt-1 h-7 w-full text-xs">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${loc.lat},${loc.lng}`}
                    target="_blank"
                    rel="noopener"
                  >
                    นำทางด้วย Google Maps <ExternalLink className="ml-1 h-3 w-3" />
                  </a>
                </Button>
              </div>
            </Popup>
          );

          const segment = riskRoadSegments[loc.id];
          const onRoad =
            segment && segment.distanceM !== null && segment.distanceM <= MAX_ROAD_SNAP_METERS;

          if (!onRoad) return null;

          return (
            <Polyline
              key={loc.id}
              positions={segment.points}
              pathOptions={{
                color: riskColor[loc.riskLevel],
                weight: 6,
                opacity: 0.95,
                lineCap: "round",
              }}
            >
              {popup}
            </Polyline>
          );
        })}

        {userPosition && (
          <>
            {userPosition.accuracy > 0 && (
              <Circle
                center={[userPosition.lat, userPosition.lng]}
                radius={userPosition.accuracy}
                pathOptions={{ color: "#2563eb", weight: 1, fillColor: "#2563eb", fillOpacity: 0.08 }}
              />
            )}
            <CircleMarker
              center={[userPosition.lat, userPosition.lng]}
              radius={8}
              pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#2563eb", fillOpacity: 1 }}
            >
              <Tooltip>ตำแหน่งของคุณ</Tooltip>
            </CircleMarker>
          </>
        )}
      </MapContainer>

      <div className="pointer-events-none absolute left-4 top-4 z-[1000] rounded-lg border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur">
        <div className="text-[11px] text-muted-foreground">สถานะอำเภอเบตงขณะนี้</div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: riskColor[level] }} />
          <span className="text-sm font-bold text-foreground">{riskLabel[level]}</span>
        </div>
      </div>

      <div className="pointer-events-auto absolute bottom-4 left-4 z-[1000] rounded-lg border border-border bg-background/95 p-3 text-xs shadow-lg backdrop-blur">
        <div className="mb-1.5 font-semibold text-foreground">ระดับความเสี่ยง</div>
        <div className="space-y-1">
          {(["safe", "watch", "warning", "critical"] as const).map((lvl) => (
            <div key={lvl} className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full border border-white"
                style={{ backgroundColor: riskColor[lvl] }}
              />
              <span className="text-muted-foreground">{riskLabel[lvl]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
