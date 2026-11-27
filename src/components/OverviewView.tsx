import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  Droplets,
  ExternalLink,
  Info,
  MapPin,
  Send,
  ShieldAlert,
  Sparkles,
  Thermometer,
  Wind,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  assessSmogDispersion,
  buildDeterministicDailyActions,
  findCleanestExposureWindow,
} from '../domain/exposureAndIndoor.ts';
import type { UiCopy } from '../domain/i18n.ts';
import type {
  AiBriefingPayload,
  AiChatResponsePayload,
  EnvironmentalSnapshot,
  HouseholdProfile,
  PlacesGroundingResult,
} from '../domain/types.ts';
import {
  askAiAssistant,
  fetchAiBriefing,
  fetchAiQuickTip,
  fetchNearbyPlacesGrounding,
} from '../services/apiClient.ts';

interface OverviewViewProps {
  snapshot: EnvironmentalSnapshot | null;
  loading: boolean;
  geminiConfigured: boolean;
  profile: HouseholdProfile;
  copy: UiCopy['overview'];
  onRetrySnapshot: () => void;
}

function getSeverityIcon(level: number | null) {
  if (!level) return <Info className="w-5 h-5 text-slate-500" aria-hidden="true" />;
  if (level <= 2) return <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />;
  if (level === 3) return <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400" aria-hidden="true" />;
  return <ShieldAlert className="w-5 h-5 text-red-700 dark:text-red-400" aria-hidden="true" />;
}

function getSeverityAccentClass(token: string): string {
  switch (token) {
    case 'good':
      return 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900';
    case 'moderate':
      return 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900';
    case 'sensitive':
      return 'text-orange-800 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/50 border-orange-200 dark:border-orange-900';
    case 'unhealthy':
    case 'very-unhealthy':
    case 'severe':
      return 'text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900';
    default:
      return 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';
  }
}

export function OverviewView({
  snapshot,
  loading,
  geminiConfigured,
  profile,
  copy,
  onRetrySnapshot,
}: OverviewViewProps) {
  const [briefing, setBriefing] = useState<AiBriefingPayload | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  const [quickTip, setQuickTip] = useState<{ tip: string; modelUsed: string; generatedAt: string } | null>(null);
  const [quickTipLoading, setQuickTipLoading] = useState(false);
  const [quickTipError, setQuickTipError] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [chatReply, setChatReply] = useState<AiChatResponsePayload | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [placesIntent, setPlacesIntent] = useState<'clean_air_parks' | 'transit_hubs' | 'indoor_public_spaces'>('clean_air_parks');
  const [placesResult, setPlacesResult] = useState<PlacesGroundingResult | null>(null);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const deterministicActions = useMemo(
    () => (snapshot ? buildDeterministicDailyActions(snapshot, profile) : []),
    [snapshot, profile]
  );

  const cleanestWindow = useMemo(
    () => (snapshot ? findCleanestExposureWindow(snapshot) : null),
    [snapshot]
  );

  const dispersion = useMemo(
    () => (snapshot ? assessSmogDispersion(snapshot) : null),
    [snapshot]
  );

  if (loading && !snapshot) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading environmental data">
        <div className="h-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-3">
        <h2 className="text-lg font-semibold">Environmental data unavailable</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          ClearAir AI could not load atmospheric readings right now. Check your network connection or try selecting another location.
        </p>
        <button
          type="button"
          onClick={onRetrySnapshot}
          className="px-4 py-2 min-h-[40px] text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-600"
        >
          Retry Data Retrieval
        </button>
      </section>
    );
  }

  const pollutantsList = Object.values(snapshot.pollutants);

  const handleGenerateBriefing = async () => {
    setBriefingLoading(true);
    setBriefingError(null);
    try {
      const result = await fetchAiBriefing(snapshot.location, snapshot.standard, profile);
      setBriefing(result);
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Unable to generate AI briefing.');
    } finally {
      setBriefingLoading(false);
    }
  };

  const handleQuickTip = async () => {
    setQuickTipLoading(true);
    setQuickTipError(null);
    try {
      const result = await fetchAiQuickTip(snapshot.location, snapshot.standard);
      setQuickTip(result);
    } catch (err) {
      setQuickTipError(err instanceof Error ? err.message : 'Unable to generate quick summary.');
    } finally {
      setQuickTipLoading(false);
    }
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < 3) {
      setChatError('Please enter a clear question (at least 3 characters).');
      return;
    }
    setChatLoading(true);
    setChatError(null);
    try {
      const reply = await askAiAssistant(trimmed, snapshot.location, snapshot.standard, profile);
      setChatReply(reply);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to answer right now.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleLookupPlaces = async (intent: 'clean_air_parks' | 'transit_hubs' | 'indoor_public_spaces') => {
    setPlacesIntent(intent);
    setPlacesLoading(true);
    setPlacesError(null);
    try {
      const result = await fetchNearbyPlacesGrounding(snapshot.location, intent);
      setPlacesResult(result);
    } catch (err) {
      setPlacesError(err instanceof Error ? err.message : 'Unable to fetch grounded nearby places.');
    } finally {
      setPlacesLoading(false);
    }
  };

  const formatShortWindow = (iso: string | null) => {
    if (!iso) return 'N/A';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="space-y-8">
      {(snapshot.status === 'unavailable' || snapshot.providerAttribution.isStale || snapshot.errorMessage) && (
        <div
          role="status"
          className="border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-sm text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-medium">
              {snapshot.status === 'unavailable'
                ? 'Live environmental measurements are currently unavailable.'
                : 'Data freshness notice'}
            </p>
            <p className="text-xs text-amber-800 dark:text-amber-300">
              {snapshot.errorMessage ??
                'The latest observation timestamp is more than 4 hours old. Treat guidance conservatively.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRetrySnapshot}
            className="px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border border-amber-400 dark:border-amber-700 text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/50 shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            Refresh Readings
          </button>
        </div>
      )}

      {/* Primary Hero Decision Summary */}
      <section
        aria-labelledby="current-aqi-heading"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 lg:p-7"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{snapshot.location.name}</span>
                {snapshot.location.country && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{snapshot.location.country}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{snapshot.aqiResult.standardName}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Updated{' '}
                  {snapshot.providerAttribution.measuredAt
                    ? new Date(snapshot.providerAttribution.measuredAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Unavailable'}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-4 pt-1">
                <h1
                  id="current-aqi-heading"
                  className="text-4xl sm:text-5xl font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-slate-50"
                >
                  {snapshot.aqiResult.aqi !== null ? snapshot.aqiResult.aqi : '—'}
                </h1>
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-medium ${getSeverityAccentClass(
                    snapshot.aqiResult.colorToken
                  )}`}
                >
                  {getSeverityIcon(snapshot.aqiResult.severityLevel)}
                  <span>{snapshot.aqiResult.textBadge}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed max-w-2xl">
                {snapshot.aqiResult.plainMeaning}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Primary driver: {snapshot.aqiResult.dominantPollutantLabel ?? 'Unavailable'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Source: {snapshot.providerAttribution.airQualityProvider}</span>
                <span aria-hidden="true">·</span>
                <span>{snapshot.providerAttribution.observationSummary}</span>
              </div>
              {snapshot.groundStation && (
                <p className="text-xs text-teal-800 dark:text-teal-300">
                  Nearest OpenAQ station: {snapshot.groundStation.stationName} ({snapshot.groundStation.provider}
                  {snapshot.groundStation.distanceKm !== null ? `, ${snapshot.groundStation.distanceKm} km away` : ''})
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-5 lg:pt-0 lg:pl-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {copy.dispersionHeading}
              </h2>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Temp</span>
                  </div>
                  <p className="mt-1 text-lg font-semibold font-mono tabular-nums">
                    {snapshot.weather.temperatureC !== null ? `${snapshot.weather.temperatureC}°C` : 'N/A'}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Humidity</span>
                  </div>
                  <p className="mt-1 text-lg font-semibold font-mono tabular-nums">
                    {snapshot.weather.humidityPercent !== null ? `${snapshot.weather.humidityPercent}%` : 'N/A'}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Wind</span>
                  </div>
                  <p className="mt-1 text-lg font-semibold font-mono tabular-nums">
                    {snapshot.weather.windSpeedKmh !== null ? `${snapshot.weather.windSpeedKmh} km/h` : 'N/A'}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Conditions: {snapshot.weather.weatherDescription} · Provider: {snapshot.weather.provider}
              </p>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Fast Gemini Summary (Flash-Lite)
                </span>
                <button
                  type="button"
                  onClick={handleQuickTip}
                  disabled={quickTipLoading}
                  className="px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600"
                >
                  {quickTipLoading ? 'Summarizing...' : quickTip ? 'Refresh Summary' : 'Summarize Now'}
                </button>
              </div>
              {quickTip && (
                <div className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed space-y-1">
                  <p>{quickTip.tip}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Model: {quickTip.modelUsed} · Grounded in live snapshot
                  </p>
                </div>
              )}
              {quickTipError && (
                <p role="alert" className="text-xs text-amber-800 dark:text-amber-300">
                  {quickTipError}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Cleanest Next-24h Exposure Window & Smog Dispersion Strip */}
        {(cleanestWindow || dispersion) && (
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
            {cleanestWindow && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Clock className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <span>{copy.cleanestWindowTitle}</span>
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                  {cleanestWindow.available
                    ? `${formatShortWindow(cleanestWindow.windowStartIso)} – ${formatShortWindow(cleanestWindow.windowEndIso)}`
                    : 'Forecast window unavailable'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">{cleanestWindow.summary}</p>
              </div>
            )}

            {dispersion && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Wind className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <span>{dispersion.headline}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {dispersion.explanation}
                </p>
              </div>
            )}
          </div>
        )}

        {snapshot.aqiResult.limitations.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
            {snapshot.aqiResult.limitations.map((note, idx) => (
              <p key={idx}>Methodological note: {note}</p>
            ))}
          </div>
        )}
      </section>

      {/* Pollutant Breakdown Strip */}
      <section aria-labelledby="pollutant-breakdown-heading" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <h2 id="pollutant-breakdown-heading" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {copy.pollutantsHeading}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hourly atmospheric values converted to {snapshot.aqiResult.standardName} units
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pollutantsList.map((item) => (
            <div
              key={item.pollutant}
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-medium text-slate-800 dark:text-slate-200">{item.label}</h3>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Sub-index: {item.subIndex !== null ? item.subIndex : 'N/A'}
                </span>
              </div>
              <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                {item.value !== null ? `${item.value}` : 'Unavailable'}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  {item.value !== null ? item.unit : ''}
                </span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {item.categoryLabel ?? 'No active category'} · {item.averagingPeriod}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Deterministic Decision Support */}
      <section aria-labelledby="daily-decisions-heading" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <h2 id="daily-decisions-heading" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {copy.dailyDecisionsHeading}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Rule-based guidance tailored to your household focus ({profile.routineFocus.replace(/_/g, ' ')})
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {deterministicActions.map((rec, idx) => (
            <article
              key={idx}
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-5 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {rec.classification.replace(/_/g, ' ')}
                </p>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {rec.title}
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {rec.recommendation}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Action:</strong> {rec.suggestedAction}
                </p>
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Data basis:</strong> {rec.supportingData}
                </p>
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Limitation:</strong> {rec.limitations}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Grounded Gemini AI Intelligence & Maps Grounding */}
      <section aria-labelledby="ai-intelligence-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 id="ai-intelligence-heading" className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>{copy.assistantTitle}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Server-side Gemini 4 Hydrogen · Grounded strictly in verified environmental metrics · Schema-validated output
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateBriefing}
              disabled={briefingLoading}
              className="px-4 py-2 min-h-[40px] text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
            >
              {briefingLoading ? 'Analyzing Data...' : copy.generateBriefing}
            </button>
          </div>

          {!geminiConfigured && (
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
              AI briefing and Q&amp;A require a server-side <code className="font-mono">GEMINI_API_KEY</code> configured in Secrets. All deterministic AQI calculations, trends, indoor rules, and travel emissions remain fully functional.
            </div>
          )}

          {briefingError && (
            <div role="alert" className="p-3.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200">
              {briefingError}
            </div>
          )}

          {briefing && (
            <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-1.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {briefing.modelUsed} · Generated {new Date(briefing.generatedAt).toLocaleTimeString()} · {briefing.dataBasisNotice}
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{briefing.summary}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100">Indoor Guidance</h3>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{briefing.indoorSummary}</p>
                </div>
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100">Travel Guidance</h3>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{briefing.travelSummary}</p>
                </div>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                {briefing.uncertaintyNotes.map((u, i) => (
                  <p key={i}>Uncertainty note: {u}</p>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleAskQuestion} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label htmlFor="ai-question-input" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Ask about today&apos;s air quality, school commute, or indoor ventilation
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="ai-question-input"
                type="text"
                maxLength={500}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={copy.askPlaceholder}
                className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-600"
              />
              <button
                type="submit"
                disabled={chatLoading}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{chatLoading ? 'Checking...' : copy.askButton}</span>
              </button>
            </div>
            {chatError && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                {chatError}
              </p>
            )}
          </form>

          {chatReply && (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{chatReply.answer}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {chatReply.factTypeBreakdown.verifiedFacts.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100">Environmental Facts</h4>
                    <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-300">
                      {chatReply.factTypeBreakdown.verifiedFacts.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {chatReply.factTypeBreakdown.uncertainOrUnavailable.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100">Limitations &amp; Unknowns</h4>
                    <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-300">
                      {chatReply.factTypeBreakdown.uncertainOrUnavailable.map((u, i) => (
                        <li key={i}>{u}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Model: {chatReply.modelUsed} · Sources:{' '}
                {chatReply.sources.map((s) => `${s.name} (${s.timestamp})`).join(', ')}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Compass className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>{copy.placesTitle}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Powered by Gemini 4 Hydrogen with Google Maps Grounding for {snapshot.location.name}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['clean_air_parks', 'Green Parks & Trails'],
                ['transit_hubs', 'Transit Hubs'],
                ['indoor_public_spaces', 'Indoor Civic Spaces'],
              ] as const
            ).map(([intentKey, label]) => (
              <button
                key={intentKey}
                type="button"
                onClick={() => handleLookupPlaces(intentKey)}
                disabled={placesLoading}
                className={`px-3 py-2 min-h-[40px] text-xs font-medium rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                  placesIntent === intentKey && placesResult
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {placesLoading && (
            <p aria-live="polite" className="text-xs text-slate-500 dark:text-slate-400">
              Querying Google Maps Grounding for {snapshot.location.name}...
            </p>
          )}

          {placesError && (
            <p role="alert" className="text-xs text-amber-800 dark:text-amber-300">
              {placesError}
            </p>
          )}

          {placesResult ? (
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed max-h-60 overflow-y-auto">
                {placesResult.markdown}
              </div>
              {placesResult.places.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Grounded Google Maps Links
                  </h3>
                  <ul className="space-y-1.5">
                    {placesResult.places.map((p, idx) => (
                      <li key={`${p.uri}-${idx}`}>
                        <a
                          href={p.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600"
                        >
                          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{p.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Select a category above to retrieve real-world public parks, transit hubs, or filtered indoor libraries near {snapshot.location.name} via Google Maps Grounding.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
