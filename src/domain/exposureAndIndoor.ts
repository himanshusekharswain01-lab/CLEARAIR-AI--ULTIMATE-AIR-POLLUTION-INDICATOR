import type {
  EnvironmentalSnapshot,
  HouseholdProfile,
  StructuredRecommendation,
} from './types.ts';

export interface IndoorVentilationAdvice {
  windowAction: 'keep_closed' | 'brief_cross_ventilation' | 'open_for_fresh_air' | 'uncertain';
  headline: string;
  rationale: string;
  roomGuidance: Array<{
    area: string;
    guidance: string;
  }>;
  safetyWarnings: string[];
  dataBoundaryNote: string;
}

export interface CleanestWindowAnalysis {
  available: boolean;
  windowStartIso: string | null;
  windowEndIso: string | null;
  meanForecastAqi: number | null;
  peakForecastAqi: number | null;
  summary: string;
}

export interface SmogDispersionAssessment {
  stagnationRisk: 'low' | 'moderate' | 'high' | 'unknown';
  headline: string;
  explanation: string;
}

export function findCleanestExposureWindow(
  snapshot: EnvironmentalSnapshot
): CleanestWindowAnalysis {
  const next24 = snapshot.forecast.slice(0, 24);
  if (next24.length < 3) {
    return {
      available: false,
      windowStartIso: null,
      windowEndIso: null,
      meanForecastAqi: null,
      peakForecastAqi: null,
      summary: 'Insufficient 24-hour forecast points to identify an optimal outdoor window.',
    };
  }

  let bestAvg = Number.POSITIVE_INFINITY;
  let bestStartIdx = -1;
  let peakAqi = -1;

  for (const pt of next24) {
    if (pt.aqi !== null && pt.aqi > peakAqi) {
      peakAqi = pt.aqi;
    }
  }

  for (let i = 0; i <= next24.length - 3; i += 1) {
    const a = next24[i].aqi;
    const b = next24[i + 1].aqi;
    const c = next24[i + 2].aqi;
    if (a === null || b === null || c === null) continue;
    const avg = (a + b + c) / 3;
    if (avg < bestAvg) {
      bestAvg = avg;
      bestStartIdx = i;
    }
  }

  if (bestStartIdx === -1 || !Number.isFinite(bestAvg)) {
    return {
      available: false,
      windowStartIso: null,
      windowEndIso: null,
      meanForecastAqi: null,
      peakForecastAqi: peakAqi >= 0 ? peakAqi : null,
      summary: 'Forecast AQI intervals contain missing values; cannot compute cleanest 3-hour window.',
    };
  }

  const startIso = next24[bestStartIdx].timestamp;
  const endIso = next24[bestStartIdx + 2].timestamp;
  const meanAqi = Math.round(bestAvg);

  return {
    available: true,
    windowStartIso: startIso,
    windowEndIso: endIso,
    meanForecastAqi: meanAqi,
    peakForecastAqi: peakAqi >= 0 ? peakAqi : null,
    summary: `Lowest forecast 3-hour ${snapshot.aqiResult.standardName} average is ~${meanAqi} AQI${
      peakAqi >= 0 ? ` (vs. 24h forecast peak ~${peakAqi})` : ''
    }. Forecast carries model uncertainty.`,
  };
}

export function assessSmogDispersion(snapshot: EnvironmentalSnapshot): SmogDispersionAssessment {
  const wind = snapshot.weather.windSpeedKmh;
  const humidity = snapshot.weather.humidityPercent;
  const pm25 = snapshot.pollutants.pm25.value;

  if (wind === null || pm25 === null) {
    return {
      stagnationRisk: 'unknown',
      headline: 'Dispersion conditions unavailable',
      explanation: 'Wind speed or particulate observations are missing for dispersion analysis.',
    };
  }

  if (wind < 8 && pm25 > 35.4 && (humidity === null || humidity >= 65)) {
    return {
      stagnationRisk: 'high',
      headline: 'Weak atmospheric dispersion (winter smog trapping pattern)',
      explanation: `Light winds (${wind.toFixed(1)} km/h)${
        humidity !== null ? ` and ${humidity}% humidity` : ''
      } limit vertical mixing and allow fine particulates (${pm25.toFixed(1)} µg/m³) to accumulate near ground level.`,
    };
  }

  if (wind < 14 && pm25 > 12) {
    return {
      stagnationRisk: 'moderate',
      headline: 'Moderate atmospheric dispersion',
      explanation: `Wind speed (${wind.toFixed(1)} km/h) provides partial mixing, though emissions near busy roads may linger.`,
    };
  }

  return {
    stagnationRisk: 'low',
    headline: 'Active atmospheric dispersion',
    explanation: `Current wind (${wind.toFixed(1)} km/h) supports dilution of ground-level urban emissions.`,
  };
}

export function evaluateIndoorVentilation(
  snapshot: EnvironmentalSnapshot,
  profile: HouseholdProfile
): IndoorVentilationAdvice {
  const pm25 = snapshot.pollutants.pm25.value;
  const wind = snapshot.weather.windSpeedKmh;
  const humidity = snapshot.weather.humidityPercent;

  const safetyWarnings = [
    'ClearAir AI cannot measure indoor PM2.5 without a connected physical indoor air monitor; recommendations below are derived from outdoor atmospheric data and your household setup.',
    'Avoid burning incense, candles, or indoor biomass smoke during elevated outdoor pollution, and never mix bleach with ammonia-based cleaners.',
    'Do not build unsafe DIY ozone generators or unvented combustion heaters; if using a box-fan MERV-13 filter, use a certified fan with thermal overload protection and never leave it unattended.',
  ];

  if (pm25 === null || snapshot.status === 'unavailable') {
    return {
      windowAction: 'uncertain',
      headline: 'Outdoor measurements unavailable — verify locally before ventilating',
      rationale:
        'Live outdoor PM2.5 data is currently unavailable for this location. Use visual haze, local odor, and exhaust fan controls conservatively until readings update.',
      roomGuidance: [
        {
          area: 'Kitchen & Cooking',
          guidance: profile.hasGasStoveOrSolidFuel
            ? 'Run an external-venting range hood or exhaust fan whenever cooking, especially when using gas burners.'
            : 'Use lid-covered simmering and mechanical exhaust when frying or high-heat cooking.',
        },
        {
          area: 'Living & Sleeping Spaces',
          guidance:
            'Keep dust settled with damp microfiber wiping rather than dry sweeping or un-filtered vacuuming.',
        },
      ],
      safetyWarnings,
      dataBoundaryNote: 'Outdoor PM2.5 reading is currently unavailable; indoor levels are not directly measured.',
    };
  }

  let windowAction: IndoorVentilationAdvice['windowAction'] = 'open_for_fresh_air';
  let headline = 'Outdoor air is comparatively clean for natural ventilation';
  let rationale = `Outdoor PM2.5 is ${pm25.toFixed(1)} µg/m³`;

  if (pm25 > 35.4) {
    windowAction = 'keep_closed';
    headline = 'Keep exterior windows closed and filter indoor air';
    rationale = `Outdoor PM2.5 is elevated (${pm25.toFixed(1)} µg/m³). Opening windows right now is likely to bring fine particulate matter indoors.`;
  } else if (pm25 > 12.0) {
    windowAction = 'brief_cross_ventilation';
    headline = 'Use brief, targeted cross-ventilation only during cleaner midday hours';
    rationale = `Outdoor PM2.5 is moderate (${pm25.toFixed(1)} µg/m³)${
      wind !== null ? ` with ${wind.toFixed(0)} km/h wind` : ''
    }. Short 10–15 minute air exchanges help clear indoor CO2 and cooking moisture without prolonged particle infiltration.`;
  } else {
    windowAction = 'open_for_fresh_air';
    rationale = `Outdoor PM2.5 is low (${pm25.toFixed(1)} µg/m³)${
      humidity !== null ? ` and relative humidity is ${humidity.toFixed(0)}%` : ''
    }, making natural cross-ventilation practical unless you are directly next to heavy traffic.`;
  }

  const roomGuidance = [
    {
      area: 'Kitchen & Combustion Control',
      guidance: profile.hasGasStoveOrSolidFuel
        ? 'Gas and solid-fuel cooking elevates indoor NO2 and ultrafine particles rapidly. Run your range hood on high before igniting burners and for 10 minutes afterward.'
        : 'Use back burners under an exhaust hood when sautéing or frying to capture cooking aerosols at the source.',
    },
    {
      area: 'Bedrooms & Study Areas',
      guidance:
        profile.indoorVentilationType === 'portable_hepa' || profile.indoorVentilationType === 'mixed'
          ? 'Run your HEPA purifier continuously on a quiet medium setting with bedroom doors partially closed to maintain clean-air delivery rate.'
          : 'Prioritize damp dusting on windowsills and soft surfaces; if outdoor PM2.5 stays above 35 µg/m³, seal obvious window drafts with removable weatherstripping.',
    },
    {
      area: 'Entryway & Dust Management',
      guidance:
        'Remove outdoor shoes at the door, wipe pet paws after walks on hazy days, and use fragrance-free wet mopping instead of aerosol sprays.',
    },
  ];

  return {
    windowAction,
    headline,
    rationale,
    roomGuidance,
    safetyWarnings,
    dataBoundaryNote:
      'Ventilation guidance combines outdoor atmospheric estimates with general indoor environmental science. Actual indoor air quality depends on building tightness, cooking, and filtration.',
  };
}

export function buildDeterministicDailyActions(
  snapshot: EnvironmentalSnapshot,
  profile: HouseholdProfile
): StructuredRecommendation[] {
  const aqi = snapshot.aqiResult.aqi;
  const pm25 = snapshot.pollutants.pm25.value;
  const indoor = evaluateIndoorVentilation(snapshot, profile);
  const items: StructuredRecommendation[] = [];

  if (aqi === null || pm25 === null) {
    items.push({
      title: 'Check local conditions before prolonged exertion',
      recommendation: 'Verified live pollutant data is currently unavailable for your selected location.',
      reason: 'Without current measurements, automated exposure thresholds cannot be confirmed.',
      supportingData: `Provider status: ${snapshot.providerAttribution.observationSummary}`,
      suggestedAction: 'Retry data retrieval or check a nearby regional monitoring station before long outdoor sessions.',
      expectedBenefit: 'Prevents relying on stale or guessed readings.',
      limitations: 'General educational guidance only while live observations are unavailable.',
      classification: 'unavailable_or_uncertain',
    });
    return items;
  }

  const severity = snapshot.aqiResult.severityLevel ?? 1;

  if (severity >= 4) {
    items.push({
      title: 'Shift vigorous outdoor routines indoors today',
      recommendation: `Pause high-exertion outdoor sports or long unshaded commutes while ${snapshot.aqiResult.standardName} is ${aqi} (${snapshot.aqiResult.category}).`,
      reason: 'Elevated breathing rates during vigorous exertion increase inhaled particulate dose.',
      supportingData: `${snapshot.aqiResult.standardName}: ${aqi} · Dominant pollutant: ${snapshot.aqiResult.dominantPollutantLabel ?? 'N/A'} · Measured ${snapshot.providerAttribution.measuredAt ?? 'recently'}.`,
      suggestedAction:
        profile.routineFocus === 'outdoor_worker'
          ? 'Schedule heavier physical tasks during lower-traffic hours, take shaded indoor breaks, and consider a well-fitted N95/FFP2 respirator if prolonged outdoor duty is unavoidable.'
          : 'Move workouts indoors and keep school/commute outdoor waiting time brief.',
      expectedBenefit: 'Reduces personal particulate inhalation during peak pollution hours.',
      limitations: 'Educational exposure-management guidance; not medical advice.',
      classification: 'preference_recommendation',
    });
  } else if (severity === 3) {
    items.push({
      title: 'Pace outdoor exposure for sensitive household members',
      recommendation: `Air quality is ${snapshot.aqiResult.category} (${aqi}). Keep outdoor routines shorter or lower intensity for sensitive groups.`,
      reason: 'Moderate-to-elevated pollution disproportionately affects children, older adults, and people with respiratory sensitivity during sustained exertion.',
      supportingData: `PM2.5: ${pm25.toFixed(1)} µg/m³ · Wind: ${snapshot.weather.windSpeedKmh ?? 'N/A'} km/h.`,
      suggestedAction: `If exercising outdoors (${profile.outdoorExerciseWindow}), choose parks or quieter streets set back from busy vehicle corridors.`,
      expectedBenefit: 'Lowers peak particulate dose while preserving daily mobility.',
      limitations: 'Street-level traffic pollution can exceed neighborhood modeled averages.',
      classification: 'preference_recommendation',
    });
  } else {
    items.push({
      title: 'Favorable window for regular outdoor routines',
      recommendation: `Current ${snapshot.aqiResult.standardName} is ${aqi} (${snapshot.aqiResult.category}), suitable for normal school, work, and outdoor exercise.`,
      reason: 'Modeled particulate and gas concentrations are within lower-risk thresholds.',
      supportingData: `PM2.5: ${pm25.toFixed(1)} µg/m³ · Source: ${snapshot.providerAttribution.airQualityProvider}.`,
      suggestedAction: 'Complete outdoor errands or active travel during this cleaner window.',
      expectedBenefit: 'Supports active transport while keeping exposure low.',
      limitations: 'Micro-environments near idling diesel traffic can still be localized hotspots.',
      classification: 'verified_environmental_fact',
    });
  }

  items.push({
    title: indoor.headline,
    recommendation: indoor.rationale,
    reason: 'Indoor particle concentrations track outdoor infiltration plus indoor combustion/cooking.',
    supportingData: `Outdoor PM2.5: ${pm25.toFixed(1)} µg/m³ · Ventilation setup: ${profile.indoorVentilationType.replace(/_/g, ' ')}.`,
    suggestedAction: indoor.roomGuidance[0]?.guidance ?? 'Use kitchen exhaust during cooking.',
    expectedBenefit: 'Balances fresh air exchange against outdoor fine-particulate infiltration.',
    limitations: indoor.dataBoundaryNote,
    classification: 'calculated_estimate',
  });

  items.push({
    title: 'Align commute choices with both exposure and emissions',
    recommendation:
      severity >= 4 && (profile.commuteMode === 'walking' || profile.commuteMode === 'cycling')
        ? 'Consider enclosed public transit or carpooling instead of long roadside cycling/walking while AQI is elevated.'
        : 'Prefer public transit, walking, or cycling along low-traffic corridors where safe.',
    reason: 'Active travel reduces tailpipe emissions, though roadside breathing exposure increases near congested traffic during smog episodes.',
    supportingData: `Current commute preference: ${profile.commuteMode.replace(/_/g, ' ')} · AQI: ${aqi}.`,
    suggestedAction: 'Compare emissions and corridor exposure in the Travel tab before departing.',
    expectedBenefit: 'Helps balance individual exposure management with lower transport emissions.',
    limitations: 'Emission savings are deterministic estimates and do not directly alter local AQI on their own.',
    classification: 'general_educational_guidance',
  });

  return items;
}
