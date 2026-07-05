import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/app-layout";
import { RiskMap } from "@/components/risk-map";
import { fetchLocations } from "@/lib/queries";

export const Route = createFileRoute("/monitoring")({
  head: () => ({ meta: [{ title: "แผนที่เฝ้าระวังสด" }] }),
  component: Monitoring,
});

function Monitoring() {
  const { data: locations = [] } = useQuery({ queryKey: ["locations"], queryFn: fetchLocations });
  return (
    <AppLayout title="แผนที่เฝ้าระวังสด">
      <RiskMap locations={locations} height="h-[calc(100vh-180px)]" />
    </AppLayout>
  );
}
