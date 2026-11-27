import { MapPin, Moon, RefreshCw, Sun } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type {
  AqiStandard,
  EnvironmentalSnapshot,
  HouseholdProfile,
  LocationDescriptor,
  LoggedSustainabilityAction,
} from './domain/types.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LocationSelectorModal } from './components/LocationSelectorModal.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import {
  fetchEnvironmentSnapshot,
  fetchHealth,
  resetInMemorySession,
} from './services/apiClient.ts';

const TrendsAlertsView = lazy(() =>
  import('./components/TrendsAlertsView.tsx').then((m) => ({ default: m.TrendsAlertsView }))
);
const IndoorHouseholdView = lazy(() =>
  import('./components/IndoorHouseholdView.tsx').then((m) => ({ default: m.IndoorHouseholdView }))
);
const TravelImpactView = lazy(() =>
  import('./components/TravelImpactView.tsx').then((m) => ({ default: m.TravelImpactView }))
);
const CommunityPrivacyView = lazy(() =>
  import('./components/CommunityPrivacyView.tsx').then((m) => ({ default: m.CommunityPrivacyView }))
);

type ActiveTab = 'overview' | 'trends' | 'indoor' | 'travel' | 'community';

const DEFAULT_LOCATION: LocationDescriptor = {
  name: 'New Delhi',
  admin1: 'Delhi',
  country: 'India',
  latitude: 28.6139,
  longitude: 77.209,
  source: 'preset',
};

const DEFAULT_PROFILE: HouseholdProfile = {
  householdSize: 3,
  routineFocus: 'family_school',
  commuteMode: 'public_transit',
  outdoorExerciseWindow: 'morning',
  indoorVentilationType: 'natural_windows',
  hasGasStoveOrSolidFuel: true,
  aqiAlertThreshold: 150,
};

const STORAGE_KEYS = {
  location: 'clearair.location.v1',
  standard: 'clearair.standard.v1',
  profile: 'clearair.profile.v1',
  actions: 'clearair.actions.v1',
  theme: 'clearair.theme.v1',
};

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [location, setLocation] = useState<LocationDescriptor>(() =>
    loadStoredJson<LocationDescriptor>(STORAGE_KEYS.location, DEFAULT_LOCATION)
  );
  const [standard, setStandard] = useState<AqiStandard>(() =>
    loadStoredJson<AqiStandard>(STORAGE_KEYS.standard, 'US_EPA')
  );
  const [profile, setProfile] = useState<HouseholdProfile>(() =>
    loadStoredJson<HouseholdProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE)
  );
  const [actions, setActions] = useState<LoggedSustainabilityAction[]>(() =>
    loadStoredJson<LoggedSustainabilityAction[]>(STORAGE_KEYS.actions, [])
  );
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    loadStoredJson<boolean>(STORAGE_KEYS.theme, false)
  );

  const [snapshot, setSnapshot] = useState<EnvironmentalSnapshot | null>(null);
  const [loadingSnapshot, setLoadingSnapshot] = useState<boolean>(true);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(true);
  const [locationModalOpen, setLocationModalOpen] = useState<boolean>(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.location, JSON.stringify(location));
  }, [location]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.standard, JSON.stringify(standard));
  }, [standard]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.actions, JSON.stringify(actions));
  }, [actions]);

  useEffect(() => {
    void fetchHealth()
      .then((h) => setGeminiConfigured(h.capabilities.geminiConfigured))
      .catch(() => setGeminiConfigured(false));
  }, []);

  const loadSnapshot = useCallback(async () => {
    setLoadingSnapshot(true);
    try {
      const data = await fetchEnvironmentSnapshot(location, standard);
      setSnapshot(data);

      if (
        notificationsEnabled &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        data.aqiResult.aqi !== null &&
        data.aqiResult.aqi >= profile.aqiAlertThreshold
      ) {
        new Notification(`ClearAir AI Alert: ${data.location.name}`, {
          body: `${data.aqiResult.standardName} is ${data.aqiResult.aqi} (${data.aqiResult.category}).`,
        });
      }
    } catch {
      setSnapshot(null);
    } finally {
      setLoadingSnapshot(false);
    }
  }, [location, standard, notificationsEnabled, profile.aqiAlertThreshold]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const handleLogAction = (action: Omit<LoggedSustainabilityAction, 'id' | 'dateIso'>) => {
    const newEntry: LoggedSustainabilityAction = {
      ...action,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dateIso: new Date().toISOString(),
    };
    setActions((prev) => [newEntry, ...prev]);
  };

  const handleDeleteAction = (id: string) => {
    setActions((prev) => prev.filter((a) => a.id !== id));
  };

  const handleRevokeGeolocation = () => {
    setLocation(DEFAULT_LOCATION);
  };

  const handleDeleteAllLocalData = () => {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    resetInMemorySession();
    setLocation(DEFAULT_LOCATION);
    setStandard('US_EPA');
    setProfile(DEFAULT_PROFILE);
    setActions([]);
    setNotificationsEnabled(false);
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'trends', label: 'Trends & Alerts' },
    { id: 'indoor', label: 'Indoor' },
    { id: 'travel', label: 'Travel' },
    { id: 'community', label: 'Community' },
  ];

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-teal-700 focus:text-white focus:rounded-lg"
        >
          Skip to main content
        </a>

        {/* Strict 3-Zone Top Bar Contract */}
        <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single-element Brand Wordmark */}
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('overview');
              }}
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
            >
              ClearAir AI
            </a>

            {/* Zone 2: 5 concise single-line text navigation links */}
            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={activeTab === item.id ? 'page' : undefined}
                  className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    activeTab === item.id
                      ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            {/* Zone 3: 1 primary action */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Change Location</span>
              </button>
            </div>
          </div>

          {/* Mobile compact nav row (single scrollable strip, total sticky height stays minimal) */}
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-100 dark:border-slate-800 px-4 py-1.5 flex items-center gap-2 overflow-x-auto"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={activeTab === item.id ? 'page' : undefined}
                className={`px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 min-h-[40px] ${
                  activeTab === item.id
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </header>

        {/* Below-header Workspace Toolbar */}
        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
              <span className="font-medium text-slate-900 dark:text-slate-100">{location.name}</span>
              <span aria-hidden="true">·</span>
              <span>
                {location.source === 'browser_geolocation' ? 'Device Location' : 'Manual Selection'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {location.latitude.toFixed(2)}, {location.longitude.toFixed(2)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="AQI Standard"
                className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800"
              >
                <button
                  type="button"
                  onClick={() => setStandard('US_EPA')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    standard === 'US_EPA'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  US EPA AQI
                </button>
                <button
                  type="button"
                  onClick={() => setStandard('INDIA_CPCB')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    standard === 'INDIA_CPCB'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  India CPCB
                </button>
              </div>

              <button
                type="button"
                onClick={() => void loadSnapshot()}
                disabled={loadingSnapshot}
                aria-label="Refresh environmental measurements"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingSnapshot ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Main Workspace */}
        <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
          {activeTab === 'overview' && (
            <OverviewView
              snapshot={snapshot}
              loading={loadingSnapshot}
              geminiConfigured={geminiConfigured}
              profile={profile}
              onRetrySnapshot={() => void loadSnapshot()}
            />
          )}
          <Suspense
            fallback={
              <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-500 dark:text-slate-400">
                Loading workspace section...
              </div>
            }
          >
            {activeTab === 'trends' && (
              <TrendsAlertsView
                snapshot={snapshot}
                profile={profile}
                onUpdateThreshold={(threshold) => setProfile((p) => ({ ...p, aqiAlertThreshold: threshold }))}
                notificationsEnabled={notificationsEnabled}
                onToggleNotifications={setNotificationsEnabled}
              />
            )}
            {activeTab === 'indoor' && (
              <IndoorHouseholdView
                snapshot={snapshot}
                profile={profile}
                onUpdateProfile={setProfile}
              />
            )}
            {activeTab === 'travel' && (
              <TravelImpactView
                actions={actions}
                onLogAction={handleLogAction}
                onDeleteAction={handleDeleteAction}
              />
            )}
            {activeTab === 'community' && (
              <CommunityPrivacyView
                onDeleteAllLocalData={handleDeleteAllLocalData}
                geolocationGranted={location.source === 'browser_geolocation'}
                onRevokeGeolocation={handleRevokeGeolocation}
              />
            )}
          </Suspense>
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <p>
              ClearAir AI · Environmental guidance is informational and non-diagnostic.
            </p>
            <p>
              Atmospheric data via Open-Meteo (Copernicus CAMS) · Grounded AI via Gemini
            </p>
          </div>
        </footer>

        <LocationSelectorModal
          isOpen={locationModalOpen}
          currentLocation={location}
          geolocationGranted={location.source === 'browser_geolocation'}
          onClose={() => setLocationModalOpen(false)}
          onSelectLocation={(loc) => setLocation(loc)}
          onRevokeGeolocation={handleRevokeGeolocation}
        />
      </div>
    </ErrorBoundary>
  );
}
