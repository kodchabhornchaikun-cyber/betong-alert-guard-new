import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PublicLayout } from "@/components/public-layout";
import { RiskMap } from "@/components/risk-map";
import { NearbyRiskAlert } from "@/components/nearby-risk-alert";
import { riskEmojiImage, riskLabel } from "@/lib/mock-data";
import { fetchLocations } from "@/lib/queries";
import { getOverallRiskLevel } from "@/lib/risk-score";
import { RiskBadge } from "@/components/risk-badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useState } from "react";
import { Search } from "lucide-react";
import type { GeoPosition } from "@/hooks/use-geolocation";

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "แผนที่ความเสี่ยงดินถล่ม — เบตง" },
      { name: "description", content: "แผนที่ความเสี่ยงดินถล่มพื้นที่อำเภอเบตงแบบเรียลไทม์" },
    ],
  }),
  component: MapPage,
});

function MapPage() {
  const { data: locations = [] } = useQuery({ queryKey: ["locations"], queryFn: fetchLocations });
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [userPosition, setUserPosition] = useState<GeoPosition | null>(null);
  const filtered = locations.filter((l) => {
    const matchQ = !q || l.name.includes(q) || l.subdistrict.includes(q);
    const matchF = filter === "all" || l.riskLevel === filter;
    return matchQ && matchF;
  });

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
            แผนที่ความเสี่ยงดินถล่ม
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            อำเภอเบตง จังหวัดยะลา · แสดง {filtered.length} จุดจากทั้งหมด {locations.length} จุด
          </p>
        </div>

        <div className="mt-4">
          <NearbyRiskAlert locations={locations} onPosition={setUserPosition} autoRequest />
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
          <RiskMap
            locations={filtered}
            overallLevel={getOverallRiskLevel(locations)}
            height="h-[70vh]"
            userPosition={userPosition}
          />

          <div className="space-y-4">
            <Card>
              <CardContent className="space-y-3 p-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="ค้นหาสถานที่..."
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(["all", "critical", "warning", "watch", "safe"] as const).map((k) => (
                    <button
                      key={k}
                      onClick={() => setFilter(k)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                        filter === k
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-secondary"
                      }`}
                    >
                      {k === "all" ? "ทั้งหมด" : riskLabel[k]}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-2 overflow-y-auto lg:max-h-[calc(70vh-140px)]">
              {filtered.map((loc) => {
                const emojiSrc = riskEmojiImage[loc.riskLevel];
                return (
                  <div key={loc.id} className="flex items-center gap-2">
                    {emojiSrc && (
                      <img
                        src={emojiSrc}
                        alt={loc.riskLevel}
                        className="h-10 w-10 shrink-0 object-contain"
                      />
                    )}
                    <Card className="flex-1">
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-foreground">
                              {loc.name}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                              {loc.subdistrict}
                            </div>
                          </div>
                          <RiskBadge level={loc.riskLevel} />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">คะแนน</span>
                          <span className="font-bold text-foreground">{loc.riskScore}/100</span>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
