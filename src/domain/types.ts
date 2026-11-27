export type AqiStandard = 'US_EPA' | 'INDIA_CPCB';

export type PollutantId = 'pm25' | 'pm10' | 'o3' | 'no2' | 'so2' | 'co';

export type DataObservationType =
  | 'modeled_analysis'
  | 'ground_station'
  | 'forecast'
  | 'unavailable';

export type DataQualityStatus = 'verified' | 'provisional' | 'stale' | 'missing';

export type AqiSeverityLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface PollutantMeasurement {
  pollutant: PollutantId;
  label: string;
  value: number | null;
  unit: string;
  averagingPeriod: string;
  subIndex: number | null;
  categoryLabel: string | null;
  provider: string;
  observationType: DataObservationType;
  measuredAt: string | null;
  retrievedAt: string;
  qualityStatus: DataQualityStatus;
  notes?: string;
}

export interface WeatherSnapshot {
  temperatureC: number | null;
  humidityPercent: number | null;
  windSpeedKmh: number | null;
  weatherCode: number | null;
  weatherDescription: string;
  provider: string;
  measuredAt: string | null;
  retrievedAt: string;
}

export interface AqiComputationResult {
  standard: AqiStandard;
  standardName: string;
  aqi: number | null;
  severityLevel: AqiSeverityLevel | null;
  category: string;
  textBadge: string;
  colorToken: 'good' | 'moderate' | 'sensitive' | 'unhealthy' | 'very-unhealthy' | 'severe' | 'unknown';
  dominantPollutant: PollutantId | null;
  dominantPollutantLabel: string | null;
  plainMeaning: string;
  subIndices: Record<PollutantId, number | null>;
  validPollutantsCount: number;
  limitations: string[];
}

export interface HistoricalSeriesPoint {
  timestamp: string;
  pm25: number | null;
  pm10: number | null;
  o3: number | null;
  no2: number | null;
  aqi: number | null;
  observationType: 'modeled_analysis' | 'forecast';
}

export interface GroundStationReading {
  stationName: string;
  provider: string;
  distanceKm: number | null;
  pm25: number | null;
  pm10: number | null;
  measuredAt: string;
}

export interface LocationDescriptor {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  source: 'manual_search' | 'preset' | 'browser_geolocation';
}

export interface EnvironmentalSnapshot {
  status: 'ok' | 'partial' | 'unavailable';
  location: LocationDescriptor;
  standard: AqiStandard;
  aqiResult: AqiComputationResult;
  pollutants: Record<PollutantId, PollutantMeasurement>;
  weather: WeatherSnapshot;
  groundStation: GroundStationReading | null;
  history: HistoricalSeriesPoint[];
  forecast: HistoricalSeriesPoint[];
  providerAttribution: {
    airQualityProvider: string;
    weatherProvider: string;
    observationSummary: string;
    isModeledEstimate: boolean;
    retrievedAt: string;
    measuredAt: string | null;
    isStale: boolean;
    cacheHit: boolean;
  };
  errorMessage?: string;
}

export interface HouseholdProfile {
  householdSize: number;
  routineFocus: 'family_school' | 'commuter' | 'outdoor_worker' | 'general';
  commuteMode: 'walking' | 'cycling' | 'public_transit' | 'carpool' | 'private_car' | 'remote';
  outdoorExerciseWindow: 'morning' | 'midday' | 'evening' | 'flexible';
  indoorVentilationType: 'natural_windows' | 'mechanical_hvac' | 'portable_hepa' | 'mixed';
  hasGasStoveOrSolidFuel: boolean;
  aqiAlertThreshold: number;
}

export interface StructuredRecommendation {
  title: string;
  recommendation: string;
  reason: string;
  supportingData: string;
  suggestedAction: string;
  expectedBenefit: string;
  limitations: string;
  classification:
    | 'verified_environmental_fact'
    | 'calculated_estimate'
    | 'general_educational_guidance'
    | 'preference_recommendation'
    | 'unavailable_or_uncertain';
}

export interface AiBriefingPayload {
  summary: string;
  dataBasisNotice: string;
  recommendations: StructuredRecommendation[];
  indoorSummary: string;
  travelSummary: string;
  uncertaintyNotes: string[];
  modelUsed: string;
  generatedAt: string;
  sources: Array<{ name: string; timestamp: string; url?: string }>;
}

export interface AiChatResponsePayload {
  answer: string;
  factTypeBreakdown: {
    verifiedFacts: string[];
    calculatedEstimates: string[];
    educationalGuidance: string[];
    uncertainOrUnavailable: string[];
  };
  recommendations: StructuredRecommendation[];
  sources: Array<{ name: string; timestamp: string; url?: string }>;
  modelUsed: string;
  generatedAt: string;
}

export interface PlacesGroundingResult {
  markdown: string;
  places: Array<{
    title: string;
    uri: string;
    snippet?: string;
  }>;
  modelUsed: string;
  generatedAt: string;
}

export interface CommunityPost {
  id: string;
  title: string;
  category: 'local_observation' | 'clean_air_initiative' | 'community_campaign' | 'educational_resource';
  areaLabel: string;
  body: string;
  verificationStatus: 'unverified_community' | 'official_verified';
  sourceLabel: string;
  createdAt: string;
  reportCount: number;
  isHidden: boolean;
  isOwner?: boolean;
}

export interface TravelModeOption {
  mode: 'walking' | 'cycling' | 'public_transit' | 'carpool' | 'petrol_car' | 'electric_car';
  label: string;
  distanceKm: number;
  estimatedMinutes: number;
  estimatedCo2eKg: number;
  emissionFactorKgPerKm: number;
  assumptions: string;
  exposureCaveat: string;
}

export interface LoggedSustainabilityAction {
  id: string;
  type: 'trip' | 'habit';
  label: string;
  estimatedCo2eAvoidedKg: number;
  dateIso: string;
  notes: string;
}
