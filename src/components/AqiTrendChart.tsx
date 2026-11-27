import { Table2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildChartGeometry } from '../domain/chartUtils.ts';
import type { HistoricalSeriesPoint } from '../domain/types.ts';

interface AqiTrendChartProps {
  title: string;
  subtitle: string;
  points: HistoricalSeriesPoint[];
  metric: 'aqi' | 'pm25' | 'pm10';
  unit: string;
  strokeColor?: string;
}

export function AqiTrendChart({
  title,
  subtitle,
  points,
  metric,
  unit,
  strokeColor = '#0f766e',
}: AqiTrendChartProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const chartData = useMemo(
    () => buildChartGeometry(points, metric),
    [points, metric]
  );

  const validIndices = useMemo(
    () =>
      chartData.coords
        .map((pt, idx) => (pt.val !== null ? idx : -1))
        .filter((idx) => idx !== -1),
    [chartData.coords]
  );

  const activePoint =
    selectedIndex !== null && chartData.coords[selectedIndex]
      ? chartData.coords[selectedIndex]
      : null;

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleChartKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (validIndices.length === 0) return;
    const currentPos =
      selectedIndex !== null ? validIndices.indexOf(selectedIndex) : -1;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextPos = currentPos < validIndices.length - 1 ? currentPos + 1 : 0;
      setSelectedIndex(validIndices[nextPos]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevPos = currentPos > 0 ? currentPos - 1 : validIndices.length - 1;
      setSelectedIndex(validIndices[prevPos]);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelectedIndex(validIndices[0]);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSelectedIndex(validIndices[validIndices.length - 1]);
    }
  };

  return (
    <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
            <span>
              Mean: {chartData.avgVal !== null ? `${chartData.avgVal} ${unit}` : 'N/A'}
            </span>
            {chartData.missingCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 dark:text-amber-400">
                  {chartData.missingCount} missing intervals (gaps shown)
                </span>
              </>
            )}
          </div>
          {points.length > 0 && (
            <button
              type="button"
              onClick={() => setShowTable((prev) => !prev)}
              aria-expanded={showTable}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600"
            >
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showTable ? 'View Chart' : 'Data Table'}</span>
            </button>
          )}
        </div>
      </div>

      {points.length === 0 || chartData.validCount === 0 ? (
        <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-500 dark:text-slate-400">
          No observations available for this time window.
        </div>
      ) : showTable ? (
        <div className="max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <th scope="col" className="py-2 px-3 font-medium">Timestamp</th>
                <th scope="col" className="py-2 px-3 font-medium text-right">
                  {metric.toUpperCase()} ({unit})
                </th>
                <th scope="col" className="py-2 px-3 font-medium">Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {points.map((pt) => (
                <tr key={pt.timestamp}>
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatTime(pt.timestamp)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {pt[metric] !== null ? `${pt[metric]!.toFixed(1)}` : 'Missing'}
                  </td>
                  <td className="py-2 px-3 text-slate-500 dark:text-slate-400">
                    {pt.observationType === 'forecast' ? 'Forecast' : 'Modeled Analysis'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-2">
          <div
            tabIndex={0}
            role="region"
            aria-label={`${title}. Use Left and Right arrow keys to step through ${chartData.validCount} observations, or switch to Data Table.`}
            onKeyDown={handleChartKeyDown}
            onFocus={() => {
              if (selectedIndex === null && validIndices.length > 0) {
                setSelectedIndex(validIndices[validIndices.length - 1]);
              }
            }}
            className="w-full overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            <svg
              viewBox={`0 0 ${chartData.width} ${chartData.height}`}
              className="w-full min-w-[460px] h-52"
              role="img"
              aria-label={`${title}. ${subtitle}. ${chartData.validCount} observations plotted, ${chartData.missingCount} missing intervals.`}
            >
              {[0, 0.5, 1].map((t) => {
                const y = chartData.padTop + chartData.plotH * (1 - t);
                const labelVal = Math.round(chartData.yMin + (chartData.yMax - chartData.yMin) * t);
                return (
                  <g key={t}>
                    <line
                      x1={chartData.padLeft}
                      y1={y}
                      x2={chartData.width - chartData.padRight}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={chartData.padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
                    >
                      {labelVal}
                    </text>
                  </g>
                );
              })}

              {chartData.segments.map((d, idx) => (
                <path
                  key={idx}
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={2.25}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}

              {chartData.coords.map((pt, idx) => {
                if (pt.y === null || pt.val === null) return null;
                const isSelected = selectedIndex === idx;
                return (
                  <g key={pt.timestamp}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 5 : 2.5}
                      fill={isSelected ? strokeColor : '#ffffff'}
                      stroke={strokeColor}
                      strokeWidth={1.75}
                      className="cursor-pointer"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => setSelectedIndex(idx)}
                    />
                  </g>
                );
              })}

              {chartData.coords.length > 1 && (
                <>
                  <text
                    x={chartData.padLeft}
                    y={chartData.height - 8}
                    className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
                  >
                    {formatTime(chartData.coords[0].timestamp)}
                  </text>
                  <text
                    x={chartData.width - chartData.padRight}
                    y={chartData.height - 8}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
                  >
                    {formatTime(chartData.coords[chartData.coords.length - 1].timestamp)}
                  </text>
                </>
              )}
            </svg>
          </div>

          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-2"
          >
            <span>
              {activePoint && activePoint.val !== null
                ? `Selected interval: ${formatTime(activePoint.timestamp)} — ${activePoint.val.toFixed(1)} ${unit}`
                : 'Focus chart and use Arrow keys, or hover/tap any point to inspect its timestamp and value.'}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              Line breaks indicate missing data
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
