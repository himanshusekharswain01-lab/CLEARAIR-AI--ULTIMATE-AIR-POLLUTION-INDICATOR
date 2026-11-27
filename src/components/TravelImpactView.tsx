import { Check, Leaf, Route } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  calculateEstimatedEmissionsAvoided,
  compareTravelModes,
} from '../domain/travelImpact.ts';
import type { LoggedSustainabilityAction, TravelModeOption } from '../domain/types.ts';

interface TravelImpactViewProps {
  actions: LoggedSustainabilityAction[];
  onLogAction: (action: Omit<LoggedSustainabilityAction, 'id' | 'dateIso'>) => void;
  onDeleteAction: (id: string) => void;
}

const SUSTAINABLE_HABITS: Array<{
  label: string;
  estimatedCo2eAvoidedKg: number;
  notes: string;
}> = [
  {
    label: 'Avoided engine idling during pickup / errands',
    estimatedCo2eAvoidedKg: 0.35,
    notes: 'Estimated ~10 min petrol engine idling avoided (~0.35 kg CO2e)',
  },
  {
    label: 'Air-dried laundry instead of electric tumble dryer',
    estimatedCo2eAvoidedKg: 1.2,
    notes: 'Estimated single residential dryer cycle avoided (~1.2 kg CO2e grid average)',
  },
  {
    label: 'Replaced short car errand with walking or cycling',
    estimatedCo2eAvoidedKg: 0.72,
    notes: 'Estimated 4 km solo petrol car trip replaced (~0.72 kg CO2e)',
  },
  {
    label: 'Combined multiple household errands into one trip',
    estimatedCo2eAvoidedKg: 0.9,
    notes: 'Estimated 5 km cold-start solo driving avoided (~0.90 kg CO2e)',
  },
];

export function TravelImpactView({
  actions,
  onLogAction,
  onDeleteAction,
}: TravelImpactViewProps) {
  const [distanceKm, setDistanceKm] = useState<number>(8);
  const modes = useMemo(() => compareTravelModes(distanceKm), [distanceKm]);

  const weeklySummary = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const monthAgo = now - 30 * 24 * 60 * 60 * 1000;
    let weekKg = 0;
    let monthKg = 0;
    let tripCount = 0;
    let habitCount = 0;

    for (const a of actions) {
      const ts = new Date(a.dateIso).getTime();
      if (ts >= weekAgo) weekKg += a.estimatedCo2eAvoidedKg;
      if (ts >= monthAgo) monthKg += a.estimatedCo2eAvoidedKg;
      if (a.type === 'trip') tripCount += 1;
      else habitCount += 1;
    }
    return {
      weekKg: Math.round(weekKg * 100) / 100,
      monthKg: Math.round(monthKg * 100) / 100,
      tripCount,
      habitCount,
    };
  }, [actions]);

  const handleLogModeTrip = (option: TravelModeOption) => {
    const avoided = calculateEstimatedEmissionsAvoided(option.distanceKm, option.mode, 'petrol_car');
    onLogAction({
      type: 'trip',
      label: `${option.label} (${option.distanceKm} km)`,
      estimatedCo2eAvoidedKg: avoided,
      notes: `Estimated vs. solo petrol car baseline (0.181 kg CO2e/km) using ${option.emissionFactorKgPerKm} kg CO2e/km.`,
    });
  };

  return (
    <div className="space-y-8">
      {/* Mode Comparison */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Route className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Smart Travel &amp; Lower-Emission Comparison</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Deterministic DEFRA/EPA passenger-km emission estimates · Emissions avoided do not guarantee lower roadside personal exposure
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="trip-distance-input" className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              One-way distance (km):
            </label>
            <input
              id="trip-distance-input"
              type="number"
              min={0.5}
              max={200}
              step={0.5}
              value={distanceKm}
              onChange={(e) => setDistanceKm(Math.max(0.5, Math.min(200, Number(e.target.value) || 1)))}
              className="w-24 px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Travel Mode</th>
                <th className="py-2.5 px-3 font-medium text-right">Est. Time</th>
                <th className="py-2.5 px-3 font-medium text-right">Est. CO2e</th>
                <th className="py-2.5 px-3 font-medium">Assumptions &amp; Exposure Caveat</th>
                <th className="py-2.5 pl-3 font-medium text-right">Log Choice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {modes.map((m) => (
                <tr key={m.mode} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {m.label}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    ~{m.estimatedMinutes} min
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {m.estimatedCo2eKg.toFixed(2)} kg
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 max-w-md">
                    <p>{m.assumptions}</p>
                    <p className="text-slate-500 dark:text-slate-500 mt-0.5">{m.exposureCaveat}</p>
                  </td>
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleLogModeTrip(m)}
                      disabled={m.mode === 'petrol_car'}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                    >
                      {m.mode === 'petrol_car' ? 'Baseline' : 'Log Trip'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Personal Impact & Sustainable Habits */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Leaf className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>Sustainable Household Habits</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Log completed habits to track estimated individual emissions avoided. Individual estimates are distinct from regional measured AQI.
          </p>
          <div className="space-y-2.5">
            {SUSTAINABLE_HABITS.map((habit) => (
              <div
                key={habit.label}
                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-slate-900 dark:text-slate-100">{habit.label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{habit.notes}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onLogAction({
                      type: 'habit',
                      label: habit.label,
                      estimatedCo2eAvoidedKg: habit.estimatedCo2eAvoidedKg,
                      notes: habit.notes,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 shrink-0"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Log</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Personal Estimated Impact Summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Calculated locally from your logged travel alternatives and sustainable habits (not a direct measurement of local AQI change).
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">7-Day Est. Avoided</p>
              <p className="text-xl font-semibold font-mono tabular-nums mt-1">{weeklySummary.weekKg} kg</p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">30-Day Est. Avoided</p>
              <p className="text-xl font-semibold font-mono tabular-nums mt-1">{weeklySummary.monthKg} kg</p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Trips Logged</p>
              <p className="text-xl font-semibold font-mono tabular-nums mt-1">{weeklySummary.tripCount}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Habits Logged</p>
              <p className="text-xl font-semibold font-mono tabular-nums mt-1">{weeklySummary.habitCount}</p>
            </div>
          </div>

          {actions.length === 0 ? (
            <div className="p-5 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-center">
              No travel choices or household habits logged yet. Use the comparison table or habit list to record your first action.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {actions.map((item) => (
                <li key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{item.label}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {new Date(item.dateIso).toLocaleDateString()} · Est. {item.estimatedCo2eAvoidedKg.toFixed(2)} kg CO2e avoided · {item.notes}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAction(item.id)}
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
