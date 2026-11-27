import type {
  AqiComputationResult,
  AqiSeverityLevel,
  AqiStandard,
  PollutantId,
} from './types.ts';

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
  category: string;
  severityLevel: AqiSeverityLevel;
  colorToken: AqiComputationResult['colorToken'];
}

/**
 * US EPA AQI breakpoints (including 2024 PM2.5 update: Good 0-9.0, Moderate 9.1-35.4 ug/m3).
 * Gas units: O3 (ppm, 8h), CO (ppm, 8h), SO2 (ppb, 1h), NO2 (ppb, 1h).
 * PM2.5 (ug/m3, 24h), PM10 (ug/m3, 24h).
 */
const US_EPA_BREAKPOINTS: Record<PollutantId, Breakpoint[]> = {
  pm25: [
    { cLow: 0, cHigh: 9.0, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 9.1, cHigh: 35.4, iLow: 51, iHigh: 100, category: 'Moderate', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150, category: 'Unhealthy for Sensitive Groups', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 55.5, cHigh: 125.4, iLow: 151, iHigh: 200, category: 'Unhealthy', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 125.5, cHigh: 225.4, iLow: 201, iHigh: 300, category: 'Very Unhealthy', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 225.5, cHigh: 325.4, iLow: 301, iHigh: 500, category: 'Hazardous', severityLevel: 6, colorToken: 'severe' },
  ],
  pm10: [
    { cLow: 0, cHigh: 54, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 55, cHigh: 154, iLow: 51, iHigh: 100, category: 'Moderate', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 155, cHigh: 254, iLow: 101, iHigh: 150, category: 'Unhealthy for Sensitive Groups', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 255, cHigh: 354, iLow: 151, iHigh: 200, category: 'Unhealthy', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 355, cHigh: 424, iLow: 201, iHigh: 300, category: 'Very Unhealthy', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 425, cHigh: 604, iLow: 301, iHigh: 500, category: 'Hazardous', severityLevel: 6, colorToken: 'severe' },
  ],
  o3: [
    // ppm (8-hour)
    { cLow: 0, cHigh: 0.054, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 0.055, cHigh: 0.070, iLow: 51, iHigh: 100, category: 'Moderate', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 0.071, cHigh: 0.085, iLow: 101, iHigh: 150, category: 'Unhealthy for Sensitive Groups', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 0.086, cHigh: 0.105, iLow: 151, iHigh: 200, category: 'Unhealthy', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 0.106, cHigh: 0.200, iLow: 201, iHigh: 300, category: 'Very Unhealthy', severityLevel: 5, colorToken: 'very-unhealthy' },
  ],
  no2: [
    // ppb (1-hour)
    { cLow: 0, cHigh: 53, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 54, cHigh: 100, iLow: 51, iHigh: 100, category: 'Moderate', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 101, cHigh: 360, iLow: 101, iHigh: 150, category: 'Unhealthy for Sensitive Groups', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 361, cHigh: 649, iLow: 151, iHigh: 200, category: 'Unhealthy', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 650, cHigh: 1249, iLow: 201, iHigh: 300, category: 'Very Unhealthy', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 1250, cHigh: 2049, iLow: 301, iHigh: 500, category: 'Hazardous', severityLevel: 6, colorToken: 'severe' },
  ],
  so2: [
    // ppb (1-hour)
    { cLow: 0, cHigh: 35, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 36, cHigh: 75, iLow: 51, iHigh: 100, category: 'Moderate', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 76, cHigh: 185, iLow: 101, iHigh: 150, category: 'Unhealthy for Sensitive Groups', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 186, cHigh: 304, iLow: 151, iHigh: 200, category: 'Unhealthy', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 305, cHigh: 604, iLow: 201, iHigh: 300, category: 'Very Unhealthy', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 605, cHigh: 1004, iLow: 301, iHigh: 500, category: 'Hazardous', severityLevel: 6, colorToken: 'severe' },
  ],
  co: [
    // ppm (8-hour)
    { cLow: 0, cHigh: 4.4, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 4.5, cHigh: 9.4, iLow: 51, iHigh: 100, category: 'Moderate', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 9.5, cHigh: 12.4, iLow: 101, iHigh: 150, category: 'Unhealthy for Sensitive Groups', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 12.5, cHigh: 15.4, iLow: 151, iHigh: 200, category: 'Unhealthy', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 15.5, cHigh: 30.4, iLow: 201, iHigh: 300, category: 'Very Unhealthy', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 30.5, cHigh: 50.4, iLow: 301, iHigh: 500, category: 'Hazardous', severityLevel: 6, colorToken: 'severe' },
  ],
};

/**
 * India CPCB National AQI breakpoints (all in ug/m3 except CO in mg/m3).
 */
const INDIA_CPCB_BREAKPOINTS: Record<PollutantId, Breakpoint[]> = {
  pm25: [
    { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 31, cHigh: 60, iLow: 51, iHigh: 100, category: 'Satisfactory', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 61, cHigh: 90, iLow: 101, iHigh: 200, category: 'Moderately Polluted', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 91, cHigh: 120, iLow: 201, iHigh: 300, category: 'Poor', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 121, cHigh: 250, iLow: 301, iHigh: 400, category: 'Very Poor', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 251, cHigh: 500, iLow: 401, iHigh: 500, category: 'Severe', severityLevel: 6, colorToken: 'severe' },
  ],
  pm10: [
    { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100, category: 'Satisfactory', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 101, cHigh: 250, iLow: 101, iHigh: 200, category: 'Moderately Polluted', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 251, cHigh: 350, iLow: 201, iHigh: 300, category: 'Poor', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 351, cHigh: 430, iLow: 301, iHigh: 400, category: 'Very Poor', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 431, cHigh: 600, iLow: 401, iHigh: 500, category: 'Severe', severityLevel: 6, colorToken: 'severe' },
  ],
  o3: [
    { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100, category: 'Satisfactory', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 101, cHigh: 168, iLow: 101, iHigh: 200, category: 'Moderately Polluted', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 169, cHigh: 208, iLow: 201, iHigh: 300, category: 'Poor', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 209, cHigh: 748, iLow: 301, iHigh: 400, category: 'Very Poor', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 749, cHigh: 1000, iLow: 401, iHigh: 500, category: 'Severe', severityLevel: 6, colorToken: 'severe' },
  ],
  no2: [
    { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100, category: 'Satisfactory', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 81, cHigh: 180, iLow: 101, iHigh: 200, category: 'Moderately Polluted', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 181, cHigh: 280, iLow: 201, iHigh: 300, category: 'Poor', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 281, cHigh: 400, iLow: 301, iHigh: 400, category: 'Very Poor', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 401, cHigh: 800, iLow: 401, iHigh: 500, category: 'Severe', severityLevel: 6, colorToken: 'severe' },
  ],
  so2: [
    { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100, category: 'Satisfactory', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 81, cHigh: 380, iLow: 101, iHigh: 200, category: 'Moderately Polluted', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 381, cHigh: 800, iLow: 201, iHigh: 300, category: 'Poor', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 801, cHigh: 1600, iLow: 301, iHigh: 400, category: 'Very Poor', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 1601, cHigh: 2620, iLow: 401, iHigh: 500, category: 'Severe', severityLevel: 6, colorToken: 'severe' },
  ],
  co: [
    // mg/m3
    { cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50, category: 'Good', severityLevel: 1, colorToken: 'good' },
    { cLow: 1.1, cHigh: 2.0, iLow: 51, iHigh: 100, category: 'Satisfactory', severityLevel: 2, colorToken: 'moderate' },
    { cLow: 2.1, cHigh: 10.0, iLow: 101, iHigh: 200, category: 'Moderately Polluted', severityLevel: 3, colorToken: 'sensitive' },
    { cLow: 10.1, cHigh: 17.0, iLow: 201, iHigh: 300, category: 'Poor', severityLevel: 4, colorToken: 'unhealthy' },
    { cLow: 17.1, cHigh: 34.0, iLow: 301, iHigh: 400, category: 'Very Poor', severityLevel: 5, colorToken: 'very-unhealthy' },
    { cLow: 34.1, cHigh: 50.0, iLow: 401, iHigh: 500, category: 'Severe', severityLevel: 6, colorToken: 'severe' },
  ],
};

export const POLLUTANT_LABELS: Record<PollutantId, string> = {
  pm25: 'PM2.5',
  pm10: 'PM10',
  o3: 'Ozone (O3)',
  no2: 'Nitrogen Dioxide (NO2)',
  so2: 'Sulfur Dioxide (SO2)',
  co: 'Carbon Monoxide (CO)',
};

/**
 * Convert Open-Meteo ug/m3 values into the required unit for the selected standard.
 * Standard 25C / 1 atm molecular conversion factors:
 * O3 MW=48 -> 1 ppm = 1960 ug/m3 (1 ppb = 1.96 ug/m3)
 * NO2 MW=46.01 -> 1 ppb = 1.88 ug/m3
 * SO2 MW=64.07 -> 1 ppb = 2.62 ug/m3
 * CO MW=28.01 -> 1 ppm = 1145 ug/m3; 1 mg/m3 = 1000 ug/m3
 */
export function convertUgm3ForStandard(
  pollutant: PollutantId,
  valueUgm3: number,
  standard: AqiStandard
): { value: number; unit: string } {
  if (pollutant === 'pm25' || pollutant === 'pm10') {
    return { value: valueUgm3, unit: 'µg/m³' };
  }
  if (standard === 'INDIA_CPCB') {
    if (pollutant === 'co') {
      return { value: valueUgm3 / 1000, unit: 'mg/m³' };
    }
    return { value: valueUgm3, unit: 'µg/m³' };
  }
  // US_EPA conversions
  switch (pollutant) {
    case 'o3':
      return { value: valueUgm3 / 1960, unit: 'ppm' };
    case 'no2':
      return { value: valueUgm3 / 1.88, unit: 'ppb' };
    case 'so2':
      return { value: valueUgm3 / 2.62, unit: 'ppb' };
    case 'co':
      return { value: valueUgm3 / 1145, unit: 'ppm' };
  }
}

function truncateConcentration(pollutant: PollutantId, value: number, standard: AqiStandard): number {
  if (standard === 'US_EPA') {
    if (pollutant === 'pm25' || pollutant === 'co') return Math.floor(value * 10) / 10;
    if (pollutant === 'o3') return Math.floor(value * 1000) / 1000;
    return Math.floor(value);
  }
  if (pollutant === 'co') return Math.round(value * 10) / 10;
  return Math.round(value);
}

export function calculateSubIndex(
  pollutant: PollutantId,
  rawUgm3: number | null | undefined,
  standard: AqiStandard
): number | null {
  if (rawUgm3 === null || rawUgm3 === undefined || !Number.isFinite(rawUgm3) || rawUgm3 < 0) {
    return null;
  }
  // Sanity ceiling against sensor/API glitches
  if (rawUgm3 > 50000) {
    return null;
  }

  const { value } = convertUgm3ForStandard(pollutant, rawUgm3, standard);
  const c = truncateConcentration(pollutant, value, standard);
  const table = standard === 'US_EPA' ? US_EPA_BREAKPOINTS[pollutant] : INDIA_CPCB_BREAKPOINTS[pollutant];

  for (const bp of table) {
    if (c >= bp.cLow && c <= bp.cHigh) {
      const sub = ((bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow)) * (c - bp.cLow) + bp.iLow;
      return Math.round(sub);
    }
  }

  // Above maximum breakpoint: clamp cleanly at 500 and flag in category
  const last = table[table.length - 1];
  if (c > last.cHigh) {
    return 500;
  }
  // Gap between truncated decimals (e.g., 9.04 -> 9.0 handled above, 9.09 -> 9.0)
  for (let i = 0; i < table.length - 1; i++) {
    if (c > table[i].cHigh && c < table[i + 1].cLow) {
      return table[i].iHigh;
    }
  }
  return null;
}

export function getCategoryForAqi(
  aqi: number | null,
  standard: AqiStandard
): {
  category: string;
  severityLevel: AqiSeverityLevel | null;
  colorToken: AqiComputationResult['colorToken'];
  plainMeaning: string;
  textBadge: string;
} {
  if (aqi === null || !Number.isFinite(aqi)) {
    return {
      category: 'Unavailable',
      severityLevel: null,
      colorToken: 'unknown',
      plainMeaning: 'Air-quality index cannot be computed because valid pollutant measurements are missing.',
      textBadge: 'Status: Unavailable',
    };
  }

  if (standard === 'INDIA_CPCB') {
    if (aqi <= 50) {
      return {
        category: 'Good',
        severityLevel: 1,
        colorToken: 'good',
        plainMeaning: 'Minimal air-quality impact under India CPCB thresholds. Normal outdoor activities are generally comfortable.',
        textBadge: 'Level 1 · Good',
      };
    }
    if (aqi <= 100) {
      return {
        category: 'Satisfactory',
        severityLevel: 2,
        colorToken: 'moderate',
        plainMeaning: 'Acceptable air quality, though unusually sensitive individuals may notice mild breathing discomfort.',
        textBadge: 'Level 2 · Satisfactory',
      };
    }
    if (aqi <= 200) {
      return {
        category: 'Moderately Polluted',
        severityLevel: 3,
        colorToken: 'sensitive',
        plainMeaning: 'Elevated particulates or gases. People with asthma, heart conditions, older adults, and children may experience discomfort during sustained exertion.',
        textBadge: 'Level 3 · Moderately Polluted',
      };
    }
    if (aqi <= 300) {
      return {
        category: 'Poor',
        severityLevel: 4,
        colorToken: 'unhealthy',
        plainMeaning: 'Unhealthy air on prolonged exposure. Reduce intense outdoor activity and keep indoor air filtered.',
        textBadge: 'Level 4 · Poor',
      };
    }
    if (aqi <= 400) {
      return {
        category: 'Very Poor',
        severityLevel: 5,
        colorToken: 'very-unhealthy',
        plainMeaning: 'High pollution burden. Avoid strenuous outdoor exertion and minimize exposure near busy roads or smoke sources.',
        textBadge: 'Level 5 · Very Poor',
      };
    }
    return {
      category: 'Severe',
      severityLevel: 6,
      colorToken: 'severe',
      plainMeaning: 'Severe pollution episode. Stay indoors with clean air filtration where possible and postpone outdoor exertion.',
      textBadge: 'Level 6 · Severe',
    };
  }

  // US EPA
  if (aqi <= 50) {
    return {
      category: 'Good',
      severityLevel: 1,
      colorToken: 'good',
      plainMeaning: 'Air quality is satisfactory and poses little or no risk under US EPA thresholds.',
      textBadge: 'Level 1 · Good',
    };
  }
  if (aqi <= 100) {
    return {
      category: 'Moderate',
      severityLevel: 2,
      colorToken: 'moderate',
      plainMeaning: 'Acceptable overall; a small number of people unusually sensitive to air pollution should pace prolonged outdoor exertion.',
      textBadge: 'Level 2 · Moderate',
    };
  }
  if (aqi <= 150) {
    return {
      category: 'Unhealthy for Sensitive Groups',
      severityLevel: 3,
      colorToken: 'sensitive',
      plainMeaning: 'Sensitive groups (children, older adults, outdoor workers, or people with respiratory/cardiac sensitivity) may experience effects. Others are less likely to be affected.',
      textBadge: 'Level 3 · Sensitive Groups',
    };
  }
  if (aqi <= 200) {
    return {
      category: 'Unhealthy',
      severityLevel: 4,
      colorToken: 'unhealthy',
      plainMeaning: 'Everyone may begin to experience irritation or breathing discomfort during active outdoor time; sensitive groups should move vigorous activities indoors.',
      textBadge: 'Level 4 · Unhealthy',
    };
  }
  if (aqi <= 300) {
    return {
      category: 'Very Unhealthy',
      severityLevel: 5,
      colorToken: 'very-unhealthy',
      plainMeaning: 'Health alert: the risk of respiratory and cardiovascular strain increases for everyone. Shift routines indoors and limit outdoor exposure.',
      textBadge: 'Level 5 · Very Unhealthy',
    };
  }
  return {
    category: 'Hazardous',
    severityLevel: 6,
    colorToken: 'severe',
    plainMeaning: 'Emergency-level conditions under US EPA thresholds. Everyone should avoid outdoor physical exertion and keep indoor air sealed and filtered.',
    textBadge: 'Level 6 · Hazardous',
  };
}

export function computeAqiFromConcentrations(
  concentrationsUgm3: Partial<Record<PollutantId, number | null>>,
  standard: AqiStandard,
  options?: { isHourlySnapshot?: boolean }
): AqiComputationResult {
  const pollutants: PollutantId[] = ['pm25', 'pm10', 'o3', 'no2', 'so2', 'co'];
  const subIndices: Record<PollutantId, number | null> = {
    pm25: null,
    pm10: null,
    o3: null,
    no2: null,
    so2: null,
    co: null,
  };

  let maxSub: number | null = null;
  let dominant: PollutantId | null = null;
  let validCount = 0;

  for (const p of pollutants) {
    const val = concentrationsUgm3[p];
    const sub = calculateSubIndex(p, val, standard);
    subIndices[p] = sub;
    if (sub !== null) {
      validCount += 1;
      if (maxSub === null || sub > maxSub) {
        maxSub = sub;
        dominant = p;
      }
    }
  }

  const meta = getCategoryForAqi(maxSub, standard);
  const limitations: string[] = [];

  if (options?.isHourlySnapshot) {
    limitations.push(
      'Sub-indices are computed from current hourly concentrations; official daily US EPA / CPCB reports use 24-hour averages for PM2.5/PM10 and 8-hour averages for O3/CO.'
    );
  }
  if (validCount < 3) {
    limitations.push(
      `Only ${validCount} of 6 criteria pollutants were available for this calculation.`
    );
  }
  if (standard === 'INDIA_CPCB' && subIndices.pm25 === null && subIndices.pm10 === null) {
    limitations.push(
      'Official India CPCB AQI normally requires at least 3 pollutants including PM2.5 or PM10.'
    );
  }

  return {
    standard,
    standardName: standard === 'US_EPA' ? 'US EPA AQI (2024)' : 'India National AQI (CPCB)',
    aqi: maxSub,
    severityLevel: meta.severityLevel,
    category: meta.category,
    textBadge: meta.textBadge,
    colorToken: meta.colorToken,
    dominantPollutant: dominant,
    dominantPollutantLabel: dominant ? POLLUTANT_LABELS[dominant] : null,
    plainMeaning: meta.plainMeaning,
    subIndices,
    validPollutantsCount: validCount,
    limitations,
  };
}
