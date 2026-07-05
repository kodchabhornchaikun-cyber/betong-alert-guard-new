import { useCallback, useState } from "react";

export interface GeoPosition {
  lat: number;
  lng: number;
  accuracy: number;
}

export type GeolocationStatus = "idle" | "loading" | "success" | "error";

// Thai-language error messages for the standard GeolocationPositionError codes.
function messageFor(error: GeolocationPositionError | null) {
  if (!error) return "ไม่สามารถระบุตำแหน่งได้";
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "คุณไม่ได้อนุญาตให้เข้าถึงตำแหน่ง กรุณาอนุญาตในการตั้งค่าเบราว์เซอร์";
    case error.POSITION_UNAVAILABLE:
      return "ไม่สามารถระบุตำแหน่งได้ในขณะนี้";
    case error.TIMEOUT:
      return "การขอตำแหน่งใช้เวลานานเกินไป กรุณาลองใหม่";
    default:
      return "ไม่สามารถระบุตำแหน่งได้";
  }
}

export function useGeolocation() {
  const [status, setStatus] = useState<GeolocationStatus>("idle");
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [error, setError] = useState<string | null>(null);

  const request = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("error");
      setError("เบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง");
      return;
    }
    setStatus("loading");
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setStatus("success");
      },
      (err) => {
        setStatus("error");
        setError(messageFor(err));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, []);

  return { status, position, error, request };
}
