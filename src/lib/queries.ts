import { supabase } from "./supabase";
import { calculateRiskScore, getRiskLevel } from "./risk-score";
import type { AlertRecord, Location, RiskLevel } from "./mock-data";

export async function fetchLocations(): Promise<Location[]> {
  const { data, error } = await supabase.from("locations").select("*").order("id");
  if (error) throw error;

  return data.map((row) => {
    const riskScore = calculateRiskScore({
      slope: row.slope,
      ndvi: row.ndvi,
      rainfall: row.rainfall,
      soilMoisture: row.soil_moisture,
    });
    return {
      id: row.id,
      name: row.name,
      subdistrict: row.subdistrict,
      lat: row.lat,
      lng: row.lng,
      soilMoisture: row.soil_moisture,
      ndvi: row.ndvi,
      ndmi: row.ndmi,
      slope: row.slope,
      rainfall: row.rainfall,
      confidence: row.confidence,
      updatedAt: row.updated_at,
      riskScore,
      riskLevel: getRiskLevel(riskScore),
    };
  });
}

export interface NotificationSettings {
  enabled: boolean;
  threshold: number;
}

export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  const { data, error } = await supabase
    .from("notification_settings")
    .select("enabled, threshold")
    .eq("id", "default")
    .single();
  if (error) throw error;
  return { enabled: data.enabled, threshold: Number(data.threshold) };
}

export async function saveNotificationSettings(settings: NotificationSettings): Promise<void> {
  const { error } = await supabase
    .from("notification_settings")
    .update({ enabled: settings.enabled, threshold: settings.threshold, updated_at: new Date().toISOString() })
    .eq("id", "default");
  if (error) throw error;
}

export interface LineBroadcastPreview {
  text: string | null;
  location: string;
  score: number;
  level: RiskLevel;
}

export async function previewLineBroadcast(): Promise<LineBroadcastPreview> {
  const { data, error } = await supabase.functions.invoke<LineBroadcastPreview>("line-broadcast", {
    body: { action: "preview" },
  });
  if (error) throw error;
  return data as LineBroadcastPreview;
}

export interface SatelliteSimResult {
  updated: number;
  at: string;
}

export async function runSatelliteSimulation(): Promise<SatelliteSimResult> {
  const { data, error } = await supabase.functions.invoke<SatelliteSimResult>("satellite-sim");
  if (error) throw error;
  return data as SatelliteSimResult;
}

export async function fetchAlerts(): Promise<AlertRecord[]> {
  const { data, error } = await supabase
    .from("alerts")
    .select("id, level, score, channel, status, sent_at, locations(name)")
    .order("sent_at", { ascending: false });
  if (error) throw error;

  return data.map((row) => {
    const location = Array.isArray(row.locations) ? row.locations[0] : row.locations;
    return {
      id: row.id,
      location: location?.name ?? "",
      level: row.level as RiskLevel,
      score: Number(row.score),
      time: row.sent_at,
      channel: row.channel,
      status: row.status,
    };
  });
}
