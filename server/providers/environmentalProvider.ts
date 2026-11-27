import {
  calculateSubIndex,
  computeAqiFromConcentrations,
  convertUgm3ForStandard,
  getCategoryForAqi,
  POLLUTANT_LABELS,
} from '../../src/domain/aqiEngine.ts';
import type {
  AqiStandard,
  EnvironmentalSnapshot,
  GroundStationReading,
  HistoricalSeriesPoint,
  LocationDescriptor,
  PollutantId,
  PollutantMeasurement,
  WeatherSnapshot,
} from '../../src/domain/types.ts';
import { assertAllowedUpstreamUrl } from '../security.ts';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  storedAt: number;
}

const MAX_CACHE_ENTRIES = 200;
const ENV_CACHE = new Map<string, CacheEntry<EnvironmentalSnapshot>>();
const GEO_CACHE = new Map<string, CacheEntry<LocationSearchResult[]>>();
const IN_FLIGHT_ENV = new Map<string, Promise<EnvironmentalSnapshot>>();
const IN_FLIGHT_GEO = new Map<string, Promise<LocationSearchResult[]>>();

const ENV_CACHE_TTL_MS = 10 * 60 * 1000;
const GEO_CACHE_TTL_MS = 30 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 8000;

export interface LocationSearchResult {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface EnvironmentalProvider {
  searchLocations(query: string): Promise<LocationSearchResult[]>;
  getEnvironmentalSnapshot(
    location: LocationDescriptor,
    standard: AqiStandard
  ): Promise<EnvironmentalSnapshot>;
}

function setBoundedCache<T>(map: Map<string, CacheEntry<T>>, key: string, entry: CacheEntry<T>): void {
  if (map.has(key)) {
    map.delete(key);
  }
  map.set(key, entry);
  while (map.size > MAX_CACHE_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    } else {
      break;
    }
  }
}

function wmoWeatherDescription(code: number | null): string {
  if (code === null || !Number.isFinite(code)) return 'Unavailable';
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code === 45 || code === 48) return 'Fog or mist';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Mixed sky conditions';
}

async function fetchJsonWithRetry(rawUrl: string, headers?: Record<string, string>): Promise<unknown> {
  const safeUrl = assertAllowedUpstreamUrl(rawUrl);
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    try {
      const res = await fetch(safeUrl.toString(), {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          ...headers,
        },
      });
      if (!res.ok) {
        const err = new Error(`Upstream HTTP ${res.status}`);
        if (res.status >= 500 && attempt === 0) {
          lastError = err;
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        throw err;
      }
      return await res.json();
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Upstream fetch failed');
}

export async function searchLocations(query: string): Promise<LocationSearchResult[]> {
  const normalized = query.trim().toLowerCase();
  const cached = GEO_CACHE.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const existing = IN_FLIGHT_GEO.get(normalized);
  if (existing) {
    return existing;
  }

  const task = (async () => {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      query.trim()
    )}&count=6&language=en&format=json`;

    const raw = (await fetchJsonWithRetry(url)) as {
      results?: Array<{
        name?: string;
        admin1?: string;
        country?: string;
        latitude?: number;
        longitude?: number;
      }>;
    };

    const results: LocationSearchResult[] = (raw.results ?? [])
      .filter(
        (item) =>
          typeof item.name === 'string' &&
          typeof item.latitude === 'number' &&
          typeof item.longitude === 'number'
      )
      .map((item) => ({
        name: item.name as string,
        admin1: item.admin1,
        country: item.country,
        latitude: item.latitude as number,
        longitude: item.longitude as number,
      }));

    setBoundedCache(GEO_CACHE, normalized, {
      value: results,
      expiresAt: Date.now() + GEO_CACHE_TTL_MS,
      storedAt: Date.now(),
    });

    return results;
  })();

  IN_FLIGHT_GEO.set(normalized, task);
  try {
    return await task;
  } finally {
    IN_FLIGHT_GEO.delete(normalized);
  }
}

async function tryFetchOpenAqStation(lat: number, lon: number): Promise<GroundStationReading | null> {
  const apiKey = process.env.OPENAQ_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  try {
    const url = `https://api.openaq.org/v3/locations?coordinates=${lat.toFixed(4)},${lon.toFixed(
      4
    )}&radius=25000&limit=3`;
    const data = (await fetchJsonWithRetry(url, { 'X-API-Key': apiKey })) as {
      results?: Array<{
        name?: string;
        provider?: { name?: string };
        distance?: number;
        datetimeLast?: { utc?: string };
      }>;
    };
    const first = data.results?.[0];
    if (!first || !first.name) return null;
    return {
      stationName: first.name,
      provider: first.provider?.name ?? 'OpenAQ v3',
      distanceKm:
        typeof first.distance === 'number' ? Math.round((first.distance / 1000) * 10) / 10 : null,
      pm25: null,
      pm10: null,
      measuredAt: first.datetimeLast?.utc ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function buildPollutantMeasurement(
  pollutant: PollutantId,
  rawUgm3: number | null | undefined,
  standard: AqiStandard,
  measuredAt: string | null,
  retrievedAt: string,
  isStale: boolean
): PollutantMeasurement {
  const valid = typeof rawUgm3 === 'number' && Number.isFinite(rawUgm3) && rawUgm3 >= 0;
  const converted = valid ? convertUgm3ForStandard(pollutant, rawUgm3, standard) : null;
  const subIndex = valid ? calculateSubIndex(pollutant, rawUgm3, standard) : null;
  const cat = getCategoryForAqi(subIndex, standard);

  return {
    pollutant,
    label: POLLUTANT_LABELS[pollutant],
    value: converted ? Math.round(converted.value * 100) / 100 : null,
    unit: converted ? converted.unit : pollutant === 'co' && standard === 'INDIA_CPCB' ? 'mg/m³' : 'µg/m³',
    averagingPeriod: 'Hourly modeled snapshot',
    subIndex,
    categoryLabel: subIndex !== null ? cat.category : null,
    provider: 'Open-Meteo Air Quality (Copernicus CAMS)',
    observationType: valid ? 'modeled_analysis' : 'unavailable',
    measuredAt,
    retrievedAt,
    qualityStatus: !valid ? 'missing' : isStale ? 'stale' : 'provisional',
  };
}

export async function getEnvironmentalSnapshot(
  location: LocationDescriptor,
  standard: AqiStandard
): Promise<EnvironmentalSnapshot> {
  const cacheKey = `${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}:${standard}`;
  const cached = ENV_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      ...cached.value,
      location,
      providerAttribution: {
        ...cached.value.providerAttribution,
        cacheHit: true,
      },
    };
  }

  const inFlight = IN_FLIGHT_ENV.get(cacheKey);
  if (inFlight) {
    const shared = await inFlight;
    return {
      ...shared,
      location,
      providerAttribution: {
        ...shared.providerAttribution,
        cacheHit: true,
      },
    };
  }

  const task = (async (): Promise<EnvironmentalSnapshot> => {
    const retrievedAt = new Date().toISOString();
    const aqUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality` +
      `?latitude=${location.latitude.toFixed(4)}` +
      `&longitude=${location.longitude.toFixed(4)}` +
      `&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone` +
      `&hourly=pm10,pm2_5,ozone,nitrogen_dioxide` +
      `&past_days=5&forecast_days=3&timezone=auto`;

    const wxUrl =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${location.latitude.toFixed(4)}` +
      `&longitude=${location.longitude.toFixed(4)}` +
      `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code` +
      `&timezone=auto`;

    try {
      const [aqData, wxData, groundStation] = await Promise.all([
        fetchJsonWithRetry(aqUrl) as Promise<{
          current?: {
            time?: string;
            pm10?: number | null;
            pm2_5?: number | null;
            carbon_monoxide?: number | null;
            nitrogen_dioxide?: number | null;
            sulphur_dioxide?: number | null;
            ozone?: number | null;
          };
          hourly?: {
            time?: string[];
            pm10?: Array<number | null>;
            pm2_5?: Array<number | null>;
            ozone?: Array<number | null>;
            nitrogen_dioxide?: Array<number | null>;
          };
        }>,
        fetchJsonWithRetry(wxUrl).catch(() => null) as Promise<{
          current?: {
            time?: string;
            temperature_2m?: number | null;
            relative_humidity_2m?: number | null;
            wind_speed_10m?: number | null;
            weather_code?: number | null;
          };
        } | null>,
        tryFetchOpenAqStation(location.latitude, location.longitude),
      ]);

      const current = aqData.current ?? {};
      const measuredAt = current.time ?? null;
      const isStale = measuredAt
        ? Date.now() - new Date(measuredAt).getTime() > 4 * 60 * 60 * 1000
        : true;

      const rawConcentrations: Partial<Record<PollutantId, number | null>> = {
        pm25: current.pm2_5 ?? null,
        pm10: current.pm10 ?? null,
        o3: current.ozone ?? null,
        no2: current.nitrogen_dioxide ?? null,
        so2: current.sulphur_dioxide ?? null,
        co: current.carbon_monoxide ?? null,
      };

      const aqiResult = computeAqiFromConcentrations(rawConcentrations, standard, {
        isHourlySnapshot: true,
      });

      const pollutants: Record<PollutantId, PollutantMeasurement> = {
        pm25: buildPollutantMeasurement('pm25', rawConcentrations.pm25, standard, measuredAt, retrievedAt, isStale),
        pm10: buildPollutantMeasurement('pm10', rawConcentrations.pm10, standard, measuredAt, retrievedAt, isStale),
        o3: buildPollutantMeasurement('o3', rawConcentrations.o3, standard, measuredAt, retrievedAt, isStale),
        no2: buildPollutantMeasurement('no2', rawConcentrations.no2, standard, measuredAt, retrievedAt, isStale),
        so2: buildPollutantMeasurement('so2', rawConcentrations.so2, standard, measuredAt, retrievedAt, isStale),
        co: buildPollutantMeasurement('co', rawConcentrations.co, standard, measuredAt, retrievedAt, isStale),
      };

      const wxCurrent = wxData?.current;
      const weather: WeatherSnapshot = {
        temperatureC:
          typeof wxCurrent?.temperature_2m === 'number' ? Math.round(wxCurrent.temperature_2m * 10) / 10 : null,
        humidityPercent:
          typeof wxCurrent?.relative_humidity_2m === 'number'
            ? Math.round(wxCurrent.relative_humidity_2m)
            : null,
        windSpeedKmh:
          typeof wxCurrent?.wind_speed_10m === 'number' ? Math.round(wxCurrent.wind_speed_10m * 10) / 10 : null,
        weatherCode: typeof wxCurrent?.weather_code === 'number' ? wxCurrent.weather_code : null,
        weatherDescription: wmoWeatherDescription(wxCurrent?.weather_code ?? null),
        provider: wxData ? 'Open-Meteo Weather Forecast' : 'Unavailable',
        measuredAt: wxCurrent?.time ?? null,
        retrievedAt,
      };

      const hourlyTimes = aqData.hourly?.time ?? [];
      const nowMs = Date.now();
      const history: HistoricalSeriesPoint[] = [];
      const forecast: HistoricalSeriesPoint[] = [];

      for (let i = 0; i < hourlyTimes.length; i += 1) {
        const ts = hourlyTimes[i];
        const tsMs = new Date(ts).getTime();
        const pm25 = aqData.hourly?.pm2_5?.[i] ?? null;
        const pm10 = aqData.hourly?.pm10?.[i] ?? null;
        const o3 = aqData.hourly?.ozone?.[i] ?? null;
        const no2 = aqData.hourly?.nitrogen_dioxide?.[i] ?? null;
        const pointAqi = computeAqiFromConcentrations({ pm25, pm10, o3, no2 }, standard).aqi;

        if (Number.isFinite(tsMs) && tsMs <= nowMs) {
          history.push({
            timestamp: ts,
            pm25,
            pm10,
            o3,
            no2,
            aqi: pointAqi,
            observationType: 'modeled_analysis',
          });
        } else {
          forecast.push({
            timestamp: ts,
            pm25,
            pm10,
            o3,
            no2,
            aqi: pointAqi,
            observationType: 'forecast',
          });
        }
      }

      const snapshot: EnvironmentalSnapshot = {
        status: aqiResult.validPollutantsCount >= 3 ? 'ok' : aqiResult.validPollutantsCount > 0 ? 'partial' : 'unavailable',
        location,
        standard,
        aqiResult,
        pollutants,
        weather,
        groundStation,
        history: history.slice(-120),
        forecast: forecast.slice(0, 48),
        providerAttribution: {
          airQualityProvider: 'Open-Meteo Air Quality API (Copernicus CAMS)',
          weatherProvider: wxData ? 'Open-Meteo Weather API' : 'Weather provider unavailable',
          observationSummary:
            'Assimilated atmospheric model analysis & forecast (not a direct rooftop regulatory sensor)',
          isModeledEstimate: true,
          retrievedAt,
          measuredAt,
          isStale,
          cacheHit: false,
        },
      };

      setBoundedCache(ENV_CACHE, cacheKey, {
        value: snapshot,
        expiresAt: Date.now() + ENV_CACHE_TTL_MS,
        storedAt: Date.now(),
      });

      return snapshot;
    } catch (err) {
      if (cached) {
        return {
          ...cached.value,
          location,
          providerAttribution: {
            ...cached.value.providerAttribution,
            isStale: true,
            cacheHit: true,
          },
          errorMessage:
            'Live environmental provider temporarily unreachable; showing last retrieved cached reading.',
        };
      }

      const emptyPollutant = (p: PollutantId): PollutantMeasurement =>
        buildPollutantMeasurement(p, null, standard, null, retrievedAt, true);

      return {
        status: 'unavailable',
        location,
        standard,
        aqiResult: computeAqiFromConcentrations({}, standard),
        pollutants: {
          pm25: emptyPollutant('pm25'),
          pm10: emptyPollutant('pm10'),
          o3: emptyPollutant('o3'),
          no2: emptyPollutant('no2'),
          so2: emptyPollutant('so2'),
          co: emptyPollutant('co'),
        },
        weather: {
          temperatureC: null,
          humidityPercent: null,
          windSpeedKmh: null,
          weatherCode: null,
          weatherDescription: 'Unavailable',
          provider: 'Unavailable',
          measuredAt: null,
          retrievedAt,
        },
        groundStation: null,
        history: [],
        forecast: [],
        providerAttribution: {
          airQualityProvider: 'Open-Meteo Air Quality API (Unavailable)',
          weatherProvider: 'Open-Meteo Weather API (Unavailable)',
          observationSummary: 'Live atmospheric data could not be retrieved.',
          isModeledEstimate: true,
          retrievedAt,
          measuredAt: null,
          isStale: true,
          cacheHit: false,
        },
        errorMessage:
          err instanceof Error
            ? `Environmental data provider error: ${err.message}`
            : 'Unable to retrieve environmental data.',
      };
    }
  })();

  IN_FLIGHT_ENV.set(cacheKey, task);
  try {
    return await task;
  } finally {
    IN_FLIGHT_ENV.delete(cacheKey);
  }
}

export const openMeteoEnvironmentalProvider: EnvironmentalProvider = {
  searchLocations,
  getEnvironmentalSnapshot,
};
