import type { RiskLevel } from "./mock-data";

// Weighted Score method — Risk(%) = (W1*S + W2*R + W3*V) * 10
// S, R, V are each scored 0–10; rainfall carries the heaviest weight
// since it's the main trigger for landslides on already-saturated slopes.
export const RISK_WEIGHTS = {
  slope: 0.25, // W1 — slope angle (static factor)
  rainfall: 0.5, // W2 — 24h rainfall + soil saturation (dynamic trigger)
  vegetation: 0.25, // W3 — vegetation cover as a proxy for slope vulnerability
};

export const RISK_THRESHOLDS: Record<Exclude<RiskLevel, "safe">, number> = {
  watch: 35,
  warning: 55,
  critical: 75,
};

export interface RiskFactors {
  slope: number; // degrees
  ndvi: number; // 0–1, vegetation index (higher = more cover = more stable)
  rainfall: number; // mm/24h
  soilMoisture: number; // %
}

function clampScore10(value: number, max: number) {
  return Math.max(0, Math.min(10, (value / max) * 10));
}

export function calculateRiskScore({ slope, ndvi, rainfall, soilMoisture }: RiskFactors): number {
  const slopeScore = clampScore10(slope, 40); // 40°+ treated as max risk
  const rainfallScore = clampScore10(rainfall, 150) * 0.6 + clampScore10(soilMoisture, 100) * 0.4;
  const vegetationScore = clampScore10((1 - ndvi) * 10, 10); // bare ground = high risk

  const raw =
    RISK_WEIGHTS.slope * slopeScore +
    RISK_WEIGHTS.rainfall * rainfallScore +
    RISK_WEIGHTS.vegetation * vegetationScore;

  return Math.round(Math.max(0, Math.min(100, raw * 10)));
}

export function getRiskLevel(score: number): RiskLevel {
  if (score >= RISK_THRESHOLDS.critical) return "critical";
  if (score >= RISK_THRESHOLDS.warning) return "warning";
  if (score >= RISK_THRESHOLDS.watch) return "watch";
  return "safe";
}

const SEVERITY_ORDER: RiskLevel[] = ["safe", "watch", "warning", "critical"];

// District-wide status escalates to the worst level found among its monitored
// points — the same convention used by regional weather/hazard warnings.
export function getOverallRiskLevel(locations: { riskLevel: RiskLevel }[]): RiskLevel {
  return locations.reduce<RiskLevel>(
    (worst, l) => (SEVERITY_ORDER.indexOf(l.riskLevel) > SEVERITY_ORDER.indexOf(worst) ? l.riskLevel : worst),
    "safe",
  );
}
