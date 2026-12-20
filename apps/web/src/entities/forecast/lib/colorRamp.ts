import { RISK, RISK_LEVELS } from "@/entities/risk/@x/forecast";

const STEPS = 256;
const CHANNELS = 4;
const MAX_SEVERITY = RISK_LEVELS.length - 1;

/** Calm weather is almost clear, danger is nearly solid. One opacity per risk level. */
const OPACITY = [0.2, 0.62, 0.74, 0.82, 0.88];

/** RGBA values for severity 0 to 4, four per step. */
export const COLOR_RAMP = buildRamp();

/** Where the color for a severity starts in COLOR_RAMP. */
export function rampOffset(severity: number): number {
  const step = Math.round((severity / MAX_SEVERITY) * (STEPS - 1));

  return Math.min(step, STEPS - 1) * CHANNELS;
}

function buildRamp(): Uint8Array {
  const stops = RISK_LEVELS.map((level, index) => [...hexToRgb(RISK[level].color), OPACITY[index] * 255]);
  const ramp = new Uint8Array(STEPS * CHANNELS);

  for (let step = 0; step < STEPS; step++) {
    const position = (step / (STEPS - 1)) * MAX_SEVERITY;
    const low = Math.min(Math.floor(position), MAX_SEVERITY - 1);
    const share = position - low;

    for (let channel = 0; channel < CHANNELS; channel++) {
      const from = stops[low][channel];
      const to = stops[low + 1][channel];

      ramp[step * CHANNELS + channel] = from + (to - from) * share;
    }
  }

  return ramp;
}

function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);

  return [value >> 16, (value >> 8) & 255, value & 255];
}
