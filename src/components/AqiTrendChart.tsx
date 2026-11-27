import { useMemo, useState } from 'react';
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

  const chartData = useMemo(() => {
    const values = points.map((p) => p[metric]);
    const validVals = values.filter((v): v is number => v !== null && Number.isFinite(v));
    const missingCount = values.length - validVals.length;
    const minVal = validVals.length ? Math.min(...validVals) : 0;
    const maxVal = validVals.length ? Math.max(...validVals) : 100;
    const yMax = Math.max(10, Math.ceil(maxVal * 1.15));
    const yMin = Math.max(0, Math.floor(minVal * 0.85));

    const width = 760;
    const height = 220;
    const padLeft = 48;
    const padRight = 16;
    const padTop = 18;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    // Build discrete continuous segments — NEVER connect across null gaps
    const segments: string[] = [];
    let currentSegment: string[] = [];

    const coords = points.map((pt, idx) => {
      const x =
        points.length <= 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW;
      const val = pt[metric];
      if (val === null || !Number.isFinite(val)) {
        if (currentSegment.length > 0) {
          segments.push(currentSegment.join(' '));
          currentSegment = [];
        }
        return { x, y: null, val: null, timestamp: pt.timestamp };
      }
      const ratio = yMax === yMin ? 0.5 : (val - yMin) / (yMax - yMin);
      const y = padTop + plotH - ratio * plotH;
      currentSegment.push(`${currentSegment.length === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      return { x, y, val, timestamp: pt.timestamp };
    });

    if (currentSegment.length > 0) {
      segments.push(currentSegment.join(' '));
    }

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      yMin,
      yMax,
      segments,
      coords,
      validCount: validVals.length,
      missingCount,
      avgVal:
        validVals.length > 0
          ? Math.round((validVals.reduce((a, b) => a + b, 0) / validVals.length) * 10) / 10
          : null,
    };
  }, [points, metric]);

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

  return (
    <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>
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
      </div>

      {points.length === 0 || chartData.validCount === 0 ? (
        <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-500 dark:text-slate-400">
          No observations available for this time window.
        </div>
      ) : (
        <div className="space-y-2">
          <div className="w-full overflow-x-auto">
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

          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-2">
            <span>
              {activePoint && activePoint.val !== null
                ? `Selected interval: ${formatTime(activePoint.timestamp)} — ${activePoint.val.toFixed(1)} ${unit}`
                : 'Hover or tap any point on the curve to inspect its timestamp and value.'}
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
