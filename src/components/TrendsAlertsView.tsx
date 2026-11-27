import { Bell, BellOff, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { EnvironmentalSnapshot, HouseholdProfile } from '../domain/types.ts';
import { AqiTrendChart } from './AqiTrendChart.tsx';

interface TrendsAlertsViewProps {
  snapshot: EnvironmentalSnapshot | null;
  profile: HouseholdProfile;
  onUpdateThreshold: (threshold: number) => void;
  notificationsEnabled: boolean;
  onToggleNotifications: (enabled: boolean) => void;
}

export function TrendsAlertsView({
  snapshot,
  profile,
  onUpdateThreshold,
  notificationsEnabled,
  onToggleNotifications,
}: TrendsAlertsViewProps) {
  const [metric, setMetric] = useState<'aqi' | 'pm25' | 'pm10'>('aqi');
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);

  const forecastAlerts = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.forecast.filter(
      (pt) => pt.aqi !== null && pt.aqi >= profile.aqiAlertThreshold
    );
  }, [snapshot, profile.aqiAlertThreshold]);

  const trendSummary = useMemo(() => {
    if (!snapshot || snapshot.history.length < 4) return null;
    const recent = snapshot.history.slice(-12).map((p) => p.aqi).filter((v): v is number => v !== null);
    const earlier = snapshot.history.slice(-36, -12).map((p) => p.aqi).filter((v): v is number => v !== null);
    if (!recent.length || !earlier.length) return null;
    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const earlierAvg = earlier.reduce((a, b) => a + b, 0) / earlier.length;
    const delta = Math.round(recentAvg - earlierAvg);
    return {
      recentAvg: Math.round(recentAvg),
      earlierAvg: Math.round(earlierAvg),
      delta,
    };
  }, [snapshot]);

  const handleRequestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      setNotificationMessage('Browser notifications are not supported in this browser.');
      return;
    }
    if (notificationsEnabled) {
      onToggleNotifications(false);
      setNotificationMessage('In-browser AQI threshold notifications paused.');
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      onToggleNotifications(true);
      setNotificationMessage(
        `Threshold notifications enabled for ${snapshot?.aqiResult.standardName ?? 'selected standard'} >= ${profile.aqiAlertThreshold}.`
      );
    } else {
      setNotificationMessage(
        'Browser notification permission was declined. On-screen threshold alerts remain active here.'
      );
    }
  };

  if (!snapshot) {
    return (
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 text-sm text-slate-600 dark:text-slate-300">
        Select a location first to view historical air quality observations, forecasts, and alert thresholds.
      </div>
    );
  }

  const unitLabel = metric === 'aqi' ? 'AQI' : 'µg/m³';
  const currentAqi = snapshot.aqiResult.aqi;
  const thresholdExceededNow = currentAqi !== null && currentAqi >= profile.aqiAlertThreshold;

  return (
    <div className="space-y-8">
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Environmental Trends &amp; Threshold Alerts</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {snapshot.location.name} · {snapshot.aqiResult.standardName} · Source: {snapshot.providerAttribution.airQualityProvider}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
            {(
              [
                ['aqi', 'AQI Index'],
                ['pm25', 'PM2.5 (µg/m³)'],
                ['pm10', 'PM10 (µg/m³)'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  metric === key
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {trendSummary && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Last 12h Mean AQI</p>
              <p className="text-2xl font-semibold font-mono tabular-nums mt-1">{trendSummary.recentAvg}</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Prior 24h Mean AQI</p>
              <p className="text-2xl font-semibold font-mono tabular-nums mt-1">{trendSummary.earlierAvg}</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">12h vs Prior 24h Change</p>
              <p className="text-2xl font-semibold font-mono tabular-nums mt-1">
                {trendSummary.delta > 0 ? `+${trendSummary.delta}` : trendSummary.delta}
              </p>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6">
        <AqiTrendChart
          title="5-Day Hourly History (Modeled Atmospheric Analysis)"
          subtitle="Open-Meteo Copernicus CAMS historical hourly series. Missing intervals are never bridged."
          points={snapshot.history}
          metric={metric}
          unit={unitLabel}
          strokeColor="#0f766e"
        />

        <AqiTrendChart
          title="48-Hour Air Quality Forecast"
          subtitle="Forecast estimates carry higher uncertainty than past observations."
          points={snapshot.forecast}
          metric={metric}
          unit={unitLabel}
          strokeColor="#b45309"
        />
      </div>

      {/* Alert Configuration */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Personal AQI Alert Threshold
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Evaluated locally against live readings and 48-hour available forecasts for {snapshot.aqiResult.standardName}.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRequestNotificationPermission}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {notificationsEnabled ? <Bell className="w-4 h-4 text-teal-700" /> : <BellOff className="w-4 h-4" />}
            <span>{notificationsEnabled ? 'Pause Browser Alerts' : 'Enable Browser Alerts'}</span>
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="aqi-threshold-slider" className="font-medium text-slate-700 dark:text-slate-200">
              Notify when AQI reaches or exceeds:
            </label>
            <span className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
              {profile.aqiAlertThreshold} AQI
            </span>
          </div>
          <input
            id="aqi-threshold-slider"
            type="range"
            min={50}
            max={350}
            step={10}
            value={profile.aqiAlertThreshold}
            onChange={(e) => onUpdateThreshold(Number(e.target.value))}
            className="w-full accent-teal-700"
          />
          <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span>50 (Good/Satisfactory)</span>
            <span>150 (Sensitive/Moderate)</span>
            <span>250+ (Poor/Very Unhealthy)</span>
          </div>
        </div>

        {notificationMessage && (
          <p role="status" className="text-xs text-slate-700 dark:text-slate-300">
            {notificationMessage}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
            <h3 className="font-medium text-slate-900 dark:text-slate-100">Current Status</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {currentAqi === null
                ? 'Current AQI is unavailable for threshold evaluation.'
                : thresholdExceededNow
                ? `Alert triggered: Current AQI (${currentAqi}) meets or exceeds your threshold (${profile.aqiAlertThreshold}).`
                : `Within threshold: Current AQI (${currentAqi}) is below your threshold (${profile.aqiAlertThreshold}).`}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
            <h3 className="font-medium text-slate-900 dark:text-slate-100">48-Hour Forecast Watch</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {forecastAlerts.length > 0
                ? `${forecastAlerts.length} upcoming hourly intervals are forecast at or above ${profile.aqiAlertThreshold} AQI (earliest: ${new Date(
                    forecastAlerts[0].timestamp
                  ).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}).`
                : `No upcoming forecast intervals exceed ${profile.aqiAlertThreshold} AQI over the next 48 hours.`}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
