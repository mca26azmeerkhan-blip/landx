import { AlertCircle } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  SectionHeader,
  type DataTableColumn,
} from '@/components/common';

interface FactorWeightRow {
  factor: string;
  weightPct: number;
  purpose: string;
  status: string;
}

const FACTOR_MODEL: FactorWeightRow[] = [
  { factor: 'Price Momentum', weightPct: 20, purpose: 'Multi-quarter direction on verified transaction series', status: 'Insufficient Verified Data' },
  { factor: 'Transaction Liquidity', weightPct: 15, purpose: 'Observed registration depth (never website clicks)', status: 'Insufficient Verified Data' },
  { factor: 'Rental Yield', weightPct: 15, purpose: 'Observed rental cash-flow relative to purchase cost', status: 'Insufficient Verified Data' },
  { factor: 'Affordability', weightPct: 10, purpose: 'Ticket size relative to regional income benchmarks', status: 'Insufficient Verified Data' },
  { factor: 'Supply Pipeline', weightPct: 10, purpose: 'Registered project completion & inventory overhang', status: 'Insufficient Verified Data' },
  { factor: 'Infrastructure Catalyst', weightPct: 10, purpose: 'Documented transit & civic corridor milestones', status: 'Insufficient Verified Data' },
  { factor: 'Valuation Attractiveness', weightPct: 10, purpose: 'Asking vs transaction spread discipline', status: 'Insufficient Verified Data' },
  { factor: 'Data Confidence', weightPct: 10, purpose: 'Sample coverage, recency, and provenance quality', status: 'Insufficient Verified Data' },
];

export function InvestmentIntelligencePage() {
  const columns: DataTableColumn<FactorWeightRow>[] = [
    { key: 'factor', header: 'Scoring Factor', render: (r) => <span className="font-medium">{r.factor}</span> },
    { key: 'weight', header: 'Configurable Weight', align: 'right', numeric: true, render: (r) => `${r.weightPct}%` },
    { key: 'purpose', header: 'Analytical Basis', render: (r) => <span className="text-text-secondary">{r.purpose}</span> },
    { key: 'status', header: 'Live Status', align: 'right', render: (r) => <Badge variant="insufficient">{r.status}</Badge> },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Investment Intelligence Scanner"
        subtitle="Explainable, configurable locality screening. Never outputs BUY/SELL calls or guaranteed appreciation claims."
      />

      <Card className="border-warning/35 bg-warning/10">
        <CardContent className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-text-primary">
              Insufficient Verified Observations — Intelligence Scores Not Manufactured
            </p>
            <p className="text-text-secondary leading-relaxed">
              LANDX does not generate opportunity or risk scores until verified Kurla and MMR observations are approved in the Admin data pipeline. Scores will then compute per category with full factor contributions.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Documented Initial Scoring Framework (v1 Draft)</CardTitle>
            <CardDescription>
              Configurable research weights totaling 100%; risk scores remain strictly separate from opportunity scores.
            </CardDescription>
          </div>
          <Badge variant="info">Explainable Model</Badge>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={FACTOR_MODEL}
            rowKey={(r) => r.factor}
            caption="Investment intelligence factor weights"
          />
        </CardContent>
      </Card>
    </div>
  );
}
