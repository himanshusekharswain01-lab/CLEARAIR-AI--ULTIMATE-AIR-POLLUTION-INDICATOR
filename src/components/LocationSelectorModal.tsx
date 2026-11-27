import { MapPin, Navigation, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LocationDescriptor } from '../domain/types.ts';
import { searchLocationsApi, type LocationSearchOption } from '../services/apiClient.ts';

interface LocationSelectorModalProps {
  isOpen: boolean;
  currentLocation: LocationDescriptor;
  geolocationGranted: boolean;
  onClose: () => void;
  onSelectLocation: (loc: LocationDescriptor) => void;
  onRevokeGeolocation: () => void;
}

const PRESET_CITIES: LocationDescriptor[] = [
  { name: 'New Delhi', admin1: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, source: 'preset' },
  { name: 'Mumbai', admin1: 'Maharashtra', country: 'India', latitude: 19.076, longitude: 72.8777, source: 'preset' },
  { name: 'London', admin1: 'England', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276, source: 'preset' },
  { name: 'San Francisco', admin1: 'California', country: 'United States', latitude: 37.7749, longitude: -122.4194, source: 'preset' },
  { name: 'Beijing', admin1: 'Beijing', country: 'China', latitude: 39.9042, longitude: 116.4074, source: 'preset' },
  { name: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, source: 'preset' },
];

export function LocationSelectorModal({
  isOpen,
  currentLocation,
  geolocationGranted,
  onClose,
  onSelectLocation,
  onRevokeGeolocation,
}: LocationSelectorModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationSearchOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setErrorMsg(null);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      setErrorMsg(null);
      try {
        const found = await searchLocationsApi(trimmed);
        setResults(found);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to search locations right now.');
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const handleUseBrowserLocation = () => {
    if (!('geolocation' in navigator)) {
      setErrorMsg('Browser geolocation is unavailable in this environment. Please search manually.');
      return;
    }
    setLocatingGps(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        onSelectLocation({
          name: `My Current Area (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
          latitude: Math.round(pos.coords.latitude * 1000) / 1000,
          longitude: Math.round(pos.coords.longitude * 1000) / 1000,
          source: 'browser_geolocation',
        });
        onClose();
      },
      (geoErr) => {
        setLocatingGps(false);
        setErrorMsg(
          geoErr.code === 1
            ? 'Location permission was declined. You can always select any city manually below.'
            : 'Unable to determine your GPS location. Please select a city manually.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 id="location-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Select Monitoring Location
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Currently viewing: {currentLocation.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location selector"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Manual search */}
          <div className="space-y-2">
            <label htmlFor="city-search-input" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Search by city or region
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="city-search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type at least 2 characters (e.g., Delhi, Seattle, Tokyo)"
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-600"
              />
            </div>

            {searching && (
              <p className="text-xs text-slate-500 dark:text-slate-400">Searching locations...</p>
            )}
            {errorMsg && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                {errorMsg}
              </p>
            )}

            {results.length > 0 && (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {results.map((item, index) => (
                  <li key={`${item.name}-${item.latitude}-${index}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLocation({
                          name: item.name,
                          admin1: item.admin1,
                          country: item.country,
                          latitude: item.latitude,
                          longitude: item.longitude,
                          source: 'manual_search',
                        });
                        onClose();
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {item.name}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {[item.admin1, item.country].filter(Boolean).length
                            ? ` · ${[item.admin1, item.country].filter(Boolean).join(', ')}`
                            : ''}
                        </span>
                      </span>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Optional Geolocation with clear privacy notice */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2.5 bg-slate-50 dark:bg-slate-950/50">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Optional Device Location
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Coordinates are sent only to fetch local air quality and weather, rounded to ~100m, and never published to community posts.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleUseBrowserLocation}
                disabled={locatingGps}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60 transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                {locatingGps ? 'Locating...' : 'Use Current Device Location'}
              </button>
              {geolocationGranted && (
                <button
                  type="button"
                  onClick={() => {
                    onRevokeGeolocation();
                    onClose();
                  }}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Clear Device Location & Switch to Manual
                </button>
              )}
            </div>
          </div>

          {/* Quick regional presets */}
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Quick Reference Cities
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PRESET_CITIES.map((city) => (
                <button
                  key={city.name}
                  type="button"
                  onClick={() => {
                    onSelectLocation(city);
                    onClose();
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 hover:border-teal-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left"
                >
                  <MapPin className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span className="truncate">{city.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
