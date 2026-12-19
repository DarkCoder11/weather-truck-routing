import type { HeatLayer, RiskLevel } from "./api";

/** Display only. The thresholds themselves are applied by the API (services/risk.py). */
export const RISK_LEVELS: RiskLevel[] = ["LOW", "MODERATE", "HIGH", "SEVERE", "NO_TRAVEL"];

export const RISK: Record<RiskLevel, { label: string; color: string }> = {
  LOW: { label: "Low", color: "#2f9e78" },
  MODERATE: { label: "Moderate", color: "#e8b310" },
  HIGH: { label: "High", color: "#ee7417" },
  SEVERE: { label: "Severe", color: "#cf2441" },
  NO_TRAVEL: { label: "No Travel", color: "#5c1c70" },
};

export const HEAT_LAYERS: Record<HeatLayer, { label: string; unit: string }> = {
  risk: { label: "Risk", unit: "" },
  wind: { label: "Wind", unit: "mph" },
  rain: { label: "Rain", unit: "in/hr" },
  snow: { label: "Snow", unit: "in/hr" },
};
