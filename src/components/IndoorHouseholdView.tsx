import { Home, ShieldCheck } from 'lucide-react';
import { evaluateIndoorVentilation } from '../domain/exposureAndIndoor.ts';
import type { EnvironmentalSnapshot, HouseholdProfile } from '../domain/types.ts';

interface IndoorHouseholdViewProps {
  snapshot: EnvironmentalSnapshot | null;
  profile: HouseholdProfile;
  onUpdateProfile: (next: HouseholdProfile) => void;
}

export function IndoorHouseholdView({
  snapshot,
  profile,
  onUpdateProfile,
}: IndoorHouseholdViewProps) {
  const indoorAdvice = snapshot ? evaluateIndoorVentilation(snapshot, profile) : null;

  return (
    <div className="space-y-8">
      {/* Indoor Air Quality Intelligence */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Home className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Indoor Air Quality &amp; Ventilation Guidance</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Outdoor-aware ventilation rules · Educational guidance only · No invented indoor sensor readings
            </p>
          </div>
        </div>

        {indoorAdvice ? (
          <div className="space-y-5">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
              <p className="text-xs font-medium text-teal-800 dark:text-teal-300">
                Ventilation status: {indoorAdvice.windowAction.replace(/_/g, ' ')}
              </p>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {indoorAdvice.headline}
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {indoorAdvice.rationale}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                {indoorAdvice.dataBoundaryNote}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {indoorAdvice.roomGuidance.map((room) => (
                <article
                  key={room.area}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2"
                >
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {room.area}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {room.guidance}
                  </p>
                </article>
              ))}
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Safety &amp; Measurement Boundaries
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                {indoorAdvice.safetyWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Load a location first to see outdoor-aware window ventilation rules.
          </p>
        )}
      </section>

      {/* Optional Household Routine Profile (Non-medical, Local-only) */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Optional Household Routine Preferences</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Stored locally on your device only. ClearAir AI never collects medical records or children&apos;s personal details.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="routine-focus" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Primary Daily Routine
            </label>
            <select
              id="routine-focus"
              value={profile.routineFocus}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  routineFocus: e.target.value as HouseholdProfile['routineFocus'],
                })
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="general">General Household</option>
              <option value="family_school">School &amp; Family Schedule</option>
              <option value="commuter">Daily Urban Commuter</option>
              <option value="outdoor_worker">Outdoor Work Schedule</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="commute-mode" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Usual Commute Mode
            </label>
            <select
              id="commute-mode"
              value={profile.commuteMode}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  commuteMode: e.target.value as HouseholdProfile['commuteMode'],
                })
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="public_transit">Metro / Bus Transit</option>
              <option value="walking">Walking</option>
              <option value="cycling">Cycling</option>
              <option value="carpool">Carpool</option>
              <option value="private_car">Private Vehicle</option>
              <option value="remote">Work / Study From Home</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exercise-window" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Preferred Outdoor Activity Window
            </label>
            <select
              id="exercise-window"
              value={profile.outdoorExerciseWindow}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  outdoorExerciseWindow: e.target.value as HouseholdProfile['outdoorExerciseWindow'],
                })
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="morning">Morning</option>
              <option value="midday">Midday</option>
              <option value="evening">Evening</option>
              <option value="flexible">Flexible</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ventilation-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Home Ventilation &amp; Filtration Setup
            </label>
            <select
              id="ventilation-type"
              value={profile.indoorVentilationType}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  indoorVentilationType: e.target.value as HouseholdProfile['indoorVentilationType'],
                })
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="natural_windows">Natural Windows Only</option>
              <option value="portable_hepa">Portable HEPA Air Purifier</option>
              <option value="mechanical_hvac">Central HVAC Filtration</option>
              <option value="mixed">Mixed (Windows + HEPA)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="household-size" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Household Size
            </label>
            <input
              id="household-size"
              type="number"
              min={1}
              max={20}
              value={profile.householdSize}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  householdSize: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                })
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-5">
            <input
              id="gas-stove-checkbox"
              type="checkbox"
              checked={profile.hasGasStoveOrSolidFuel}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  hasGasStoveOrSolidFuel: e.target.checked,
                })
              }
              className="w-4 h-4 accent-teal-700 rounded"
            />
            <label htmlFor="gas-stove-checkbox" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Uses gas stove or solid-fuel cooking
            </label>
          </div>
        </div>
      </section>
    </div>
  );
}
