import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

// Proxies GISTDA's SMAP soil-moisture WMS so the API key stays server-side —
// a browser-side <WMSTileLayer> pointed straight at GISTDA would leak the key
// in every tile request visible in devtools.
const GISTDA_SMAP_URL = "https://api-gateway.gistda.or.th/api/2.0/resources/maps/smap/7days/wms";

export const Route = createFileRoute("/api/smap-wms")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const apiKey = process.env.GISTDA_SMAP_API_KEY;
        if (!apiKey) {
          return new Response("GISTDA_SMAP_API_KEY is not configured", { status: 500 });
        }

        const incoming = new URL(request.url);
        const target = new URL(GISTDA_SMAP_URL);
        incoming.searchParams.forEach((value, key) => target.searchParams.set(key, value));
        target.searchParams.set("api_key", apiKey);

        const upstream = await fetch(target, { headers: { Accept: "*/*" } });
        return new Response(upstream.body, {
          status: upstream.status,
          headers: {
            "Content-Type": upstream.headers.get("Content-Type") ?? "image/png",
            "Cache-Control": "public, max-age=300",
          },
        });
      },
    },
  },
});
