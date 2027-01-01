import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import type { MarketIndexSummary } from '@/types/market';
import { formatIndexValue, formatSignedPercent } from '@/lib/formatters';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState } from '@/components/common';

export function IndexTrendPreview({ indexData }: { indexData: MarketIndexSummary }) {
  const points = indexData.series;
  const movement = formatSignedPercent(indexData.changePct);

  if (points.length < 2 || indexData.currentIndex === null) {
    return (
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{indexData.title}</CardTitle>
            <CardDescription>{indexData.seriesCode}</CardDescription>
          </div>
          <Badge variant="insufficient">Insufficient Data</Badge>
        </CardHeader>
        <EmptyState
          compact
          title="Insufficient observation history"
          description="At least two validated observations are required before rendering a historical series."
        />
      </Card>
    );
  }

  const width = 560;
  const height = 180;
  const padX = 16;
  const padY = 18;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;

  const coords = points.map((pt, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (pt.value - minVal) / range) * (height - padY * 2);
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const firstCoord = coords[0]!;
  const lastCoord = coords[coords.length - 1]!;
  const areaPath = `${linePath} L ${lastCoord.x.toFixed(1)} ${(height - padY).toFixed(1)} L ${firstCoord.x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  const strokeColor = movement.direction === 'negative' ? '#E45B62' : '#19B887';

  return (
    <Card>
      <CardHeader>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle>{indexData.title}</CardTitle>
          </div>
          <CardDescription>
            {indexData.seriesCode} • {indexData.category} ({indexData.areaBasis}) •{' '}
            {indexData.observationPeriod}
          </CardDescription>
        </div>

        <div className="text-right">
          <div className="text-xl font-semibold text-text-primary tabular-nums-strict">
            {formatIndexValue(indexData.currentIndex)}
          </div>
          <div
            className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums-strict ${
              movement.direction === 'positive'
                ? 'text-positive'
                : movement.direction === 'negative'
                  ? 'text-negative'
                  : 'text-text-secondary'
            }`}
          >
            {movement.direction === 'positive' ? (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : movement.direction === 'negative' ? (
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : null}
            <span>{movement.text}</span>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="rounded-lg border border-border bg-canvas/80 p-3">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`${indexData.title} quarterly chart`}
            className="w-full h-44 overflow-visible"
          >
            <defs>
              <linearGradient id={`grad-${indexData.seriesCode}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <line
              x1={padX}
              y1={height / 2}
              x2={width - padX}
              y2={height / 2}
              stroke="#253642"
              strokeDasharray="4 4"
            />
            <path d={areaPath} fill={`url(#grad-${indexData.seriesCode})`} />
            <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2.5" />
            {coords.map((pt) => (
              <circle
                key={pt.date}
                cx={pt.x}
                cy={pt.y}
                r="3.2"
                fill="#101820"
                stroke={strokeColor}
                strokeWidth="2"
              >
                <title>{`${pt.date}: ${pt.value.toFixed(1)}`}</title>
              </circle>
            ))}
          </svg>
          <div className="mt-2 flex items-center justify-between text-[11px] text-text-muted tabular-nums-strict">
            <span>{firstCoord.date}</span>
            <span>{points.length} quarterly periods</span>
            <span>{lastCoord.date}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
          <span className="inline-flex items-center gap-1">
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Source: {indexData.sourceName}</span>
          </span>
          <span>
            Confidence: <strong className="text-text-secondary">{indexData.confidence}</strong> (
            {indexData.sampleCount} samples)
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
