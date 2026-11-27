import type { HistoricalSeriesPoint } from './types.ts';

export interface ChartPointCoord {
  x: number;
  y: number | null;
  val: number | null;
  timestamp: string;
}

export interface ChartGeometry {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  yMin: number;
  yMax: number;
  segments: string[];
  coords: ChartPointCoord[];
  validCount: number;
  missingCount: number;
  avgVal: number | null;
}

/**
 * Pure deterministic chart geometry builder.
 * Breaks SVG paths at any null/NaN observation so missing measurements are never interpolated.
 */
export function buildChartGeometry(
  points: HistoricalSeriesPoint[],
  metric: 'aqi' | 'pm25' | 'pm10'
): ChartGeometry {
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

  const segments: string[] = [];
  let currentSegment: string[] = [];

  const coords: ChartPointCoord[] = points.map((pt, idx) => {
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
}
