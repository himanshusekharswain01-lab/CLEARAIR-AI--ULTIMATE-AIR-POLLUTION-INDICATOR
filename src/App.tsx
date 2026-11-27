import { MapPin, Moon, RefreshCw, Sun } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { UI_TRANSLATIONS, type LanguageCode } from './domain/i18n.ts';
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
  lang: 'clearair.lang.v1',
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
  const [language, setLanguage] = useState<LanguageCode>(() =>
    loadStoredJson<LanguageCode>(STORAGE_KEYS.lang, 'en')
  );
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
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  const copy = UI_TRANSLATIONS[language];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem(STORAGE_KEYS.lang, JSON.stringify(language));
  }, [language]);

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
      setLiveAnnouncement(
        `Updated air quality for ${data.location.name}: ${
          data.aqiResult.aqi ?? 'unavailable'
        } under ${data.aqiResult.standardName}, category ${data.aqiResult.category}.`
      );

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
      setLiveAnnouncement(`Failed to load air quality data for ${location.name}.`);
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
    setLanguage('en');
    setProfile(DEFAULT_PROFILE);
    setActions([]);
    setNotificationsEnabled(false);
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'overview', label: copy.nav.overview },
    { id: 'trends', label: copy.nav.trends },
    { id: 'indoor', label: copy.nav.indoor },
    { id: 'travel', label: copy.nav.travel },
    { id: 'community', label: copy.nav.community },
  ];

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-teal-700 focus:text-white focus:rounded-lg"
        >
          {copy.actions.skipToContent}
        </a>

        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>

        {/* Strict 3-Zone Top Bar Contract */}
        <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('overview');
              }}
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
            >
              ClearAir AI
            </a>

            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={activeTab === item.id ? 'page' : undefined}
                  className={`py-2 min-h-[40px] text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    activeTab === item.id
                      ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="shrink-0">
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.actions.changeLocation}</span>
              </button>
            </div>
          </div>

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
                className={`px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 min-h-[44px] focus-visible:outline-2 focus-visible:outline-teal-600 ${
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
                  aria-pressed={standard === 'US_EPA'}
                  className={`px-2.5 py-1 min-h-[32px] text-xs font-medium rounded-md whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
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
                  aria-pressed={standard === 'INDIA_CPCB'}
                  className={`px-2.5 py-1 min-h-[32px] text-xs font-medium rounded-md whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    standard === 'INDIA_CPCB'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  India CPCB
                </button>
              </div>

              <div
                role="group"
                aria-label="Language"
                className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800"
              >
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  aria-pressed={language === 'en'}
                  className={`px-2.5 py-1 min-h-[32px] text-xs font-medium rounded-md whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    language === 'en'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('hi')}
                  aria-pressed={language === 'hi'}
                  className={`px-2.5 py-1 min-h-[32px] text-xs font-medium rounded-md whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    language === 'hi'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  हिंदी
                </button>
              </div>

              <button
                type="button"
                onClick={() => void loadSnapshot()}
                disabled={loadingSnapshot}
                aria-label="Refresh environmental measurements"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingSnapshot ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{copy.actions.refresh}</span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="p-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600"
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
              copy={copy.overview}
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

        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <p>{copy.footer.disclaimer}</p>
            <p>{copy.footer.attribution}</p>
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
