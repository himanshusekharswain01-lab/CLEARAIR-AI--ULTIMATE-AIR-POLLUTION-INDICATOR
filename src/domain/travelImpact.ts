import type { TravelModeOption } from './types.ts';

/**
 * Documented passenger-km greenhouse gas emission factors (kg CO2e / passenger-km)
 * Sources: UK DEFRA / DESNZ Greenhouse Gas Conversion Factors & US EPA Mobile Combustion averages.
 * These are deterministic lifecycle/tailpipe reference averages, NOT measured trip telemetry.
 */
const MODE_SPECS: Array<{
  mode: TravelModeOption['mode'];
  label: string;
  speedKmh: number;
  emissionFactorKgPerKm: number;
  assumptions: string;
  exposureCaveat: string;
}> = [
  {
    mode: 'walking',
    label: 'Walking',
    speedKmh: 4.8,
    emissionFactorKgPerKm: 0,
    assumptions: 'Zero tailpipe emissions; average pace 4.8 km/h.',
    exposureCaveat:
      'Lower-emission option, but roadside walking next to congested traffic can still increase inhaled particulate exposure.',
  },
  {
    mode: 'cycling',
    label: 'Cycling / E-bike',
    speedKmh: 16,
    emissionFactorKgPerKm: 0.005,
    assumptions: 'Near-zero operational emissions (0.005 kg CO2e/km lifecycle allowance); average urban speed 16 km/h.',
    exposureCaveat:
      'Higher ventilation rate while pedaling increases inhaled dose along busy roads; prefer protected greenways when AQI is elevated.',
  },
  {
    mode: 'public_transit',
    label: 'Metro / City Bus',
    speedKmh: 24,
    emissionFactorKgPerKm: 0.055,
    assumptions: 'Blended urban rail & bus factor (0.055 kg CO2e/passenger-km); assumes standard occupancy and stop intervals.',
    exposureCaveat:
      'Filtered metro cars can reduce coarse dust, though crowded platforms and roadside bus stops vary locally.',
  },
  {
    mode: 'carpool',
    label: 'Carpool (2–3 riders)',
    speedKmh: 28,
    emissionFactorKgPerKm: 0.075,
    assumptions: 'Average petrol passenger car (~0.18 kg CO2e/km) split across ~2.4 occupants.',
    exposureCaveat:
      'Setting vehicle HVAC to recirculation with clean cabin filters lowers in-cabin PM2.5 relative to open windows.',
  },
  {
    mode: 'electric_car',
    label: 'Electric Car (Solo)',
    speedKmh: 28,
    emissionFactorKgPerKm: 0.052,
    assumptions: 'Grid-average electricity intensity (~0.052 kg CO2e/km); zero tailpipe NOx/CO, though brake/tire PM still occurs.',
    exposureCaveat:
      'Zero tailpipe exhaust, yet solo driving still contributes road-dust resuspension and congestion.',
  },
  {
    mode: 'petrol_car',
    label: 'Private Petrol/Diesel Car (Solo)',
    speedKmh: 28,
    emissionFactorKgPerKm: 0.181,
    assumptions: 'Average medium ICE passenger car (0.181 kg CO2e/km, single occupant).',
    exposureCaveat:
      'In-cabin air still draws roadside exhaust unless cabin filtration is maintained and set to recirculation in heavy traffic.',
  },
];

export function compareTravelModes(distanceKm: number): TravelModeOption[] {
  const safeDist = Number.isFinite(distanceKm) ? Math.max(0.2, Math.min(250, distanceKm)) : 5;

  return MODE_SPECS.map((spec) => ({
    mode: spec.mode,
    label: spec.label,
    distanceKm: Math.round(safeDist * 10) / 10,
    estimatedMinutes: Math.max(2, Math.round((safeDist / spec.speedKmh) * 60)),
    estimatedCo2eKg: Math.round(safeDist * spec.emissionFactorKgPerKm * 100) / 100,
    emissionFactorKgPerKm: spec.emissionFactorKgPerKm,
    assumptions: spec.assumptions,
    exposureCaveat: spec.exposureCaveat,
  }));
}

export function calculateEstimatedEmissionsAvoided(
  distanceKm: number,
  chosenMode: TravelModeOption['mode'],
  baselineMode: 'petrol_car' | 'carpool' = 'petrol_car'
): number {
  const safeDist = Number.isFinite(distanceKm) ? Math.max(0, Math.min(500, distanceKm)) : 0;
  const chosen = MODE_SPECS.find((m) => m.mode === chosenMode);
  const baseline = MODE_SPECS.find((m) => m.mode === baselineMode);
  if (!chosen || !baseline) return 0;
  const diff = (baseline.emissionFactorKgPerKm - chosen.emissionFactorKgPerKm) * safeDist;
  return Math.max(0, Math.round(diff * 100) / 100);
}
