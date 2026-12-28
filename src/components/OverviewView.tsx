import { AlertTriangle, ArrowRight, FileUp } from 'lucide-react';
import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppRoute, InspectionRecord } from '../types';
import {
  computeDefectCategories,
  computeKpis,
  computeTrendSeries,
} from '../utils/validationEngine';
import { SeverityText, StatusBadge } from './StatusBadge';

export function OverviewView({
  records,
  onOpenInspection,
  onNavigate,
}: {
  records: InspectionRecord[];
  onOpenInspection: (id: string) => void;
  onNavigate: (route: AppRoute) => void;
}) {
  const kpis = useMemo(() => computeKpis(records), [records]);
  const trendData = useMemo(() => computeTrendSeries(records), [records]);
  const defectData = useMemo(() => computeDefectCategories(records), [records]);

  const pieData = useMemo(
    () => [
      { name: 'Passed', value: kpis.passed, color: '#16A34A' },
      { name: 'Failed', value: kpis.failed, color: '#DC2626' },
      { name: 'Warning', value: kpis.warning, color: '#D97706' },
      { name: 'Pending', value: kpis.pending, color: '#64748B' },
    ].filter((d) => d.value > 0),
    [kpis],
  );

  const criticalRecords = useMemo(
    () => records.filter((r) => r.maxSeverity === 'CRITICAL'),
    [records],
  );

  const recentRecords = useMemo(
    () => [...records].sort((a, b) => b.inspectionDate.localeCompare(a.inspectionDate)).slice(0, 6),
    [records],
  );

  const kpiCards = [
    { label: 'Total Inspections', value: String(kpis.totalInspections), tone: 'text-slate-900', hint: 'All validated batches' },
    { label: 'Passed', value: String(kpis.passed), tone: 'text-emerald-700', hint: 'Zero tolerance breaches' },
    { label: 'Failed', value: String(kpis.failed), tone: 'text-red-700', hint: 'Out-of-tolerance lots' },
    { label: 'Pending / Warning', value: String(kpis.pending + kpis.warning), tone: 'text-amber-700', hint: `${kpis.pending} missing · ${kpis.warning} borderline` },
    { label: 'Compliance Rate', value: `${kpis.complianceRate.toFixed(1)}%`, tone: 'text-blue-700', hint: 'Passed / Total batches' },
    { label: 'Critical Deviations', value: String(kpis.criticalDeviations), tone: 'text-red-700', hint: 'Parameter-level CRITICAL' },
    { label: 'Reports Generated', value: String(kpis.reportsGenerated), tone: 'text-slate-900', hint: 'Audit exports recorded' },
    { label: 'Pending Approvals', value: String(kpis.pendingApprovals), tone: 'text-amber-700', hint: 'Awaiting manager decision' },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Executive Quality Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Deterministic tolerance validation metrics across all registered manufacturing specifications.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          <FileUp className="h-4 w-4" aria-hidden="true" />
          Upload Inspection Sheet
        </button>
      </div>

      {/* 8 Dynamic KPI Cards */}
      <section aria-label="Key quality compliance metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3.5"
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${card.tone}`}>
              {card.value}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">{card.hint}</p>
          </div>
        ))}
      </section>

      {/* 3 Interactive Charts */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Trend Area Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Inspection Trend Over Time</h2>
              <p className="text-xs text-slate-500">Daily batch outcomes by deterministic status</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-emerald-600" />Pass</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-red-600" />Fail</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-amber-600" />Pending/Warn</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(d) => String(d).slice(5)} />
                <YAxis allowDecimals={false} domain={[0, 'auto']} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotoneX" dataKey="PASS" stackId="1" stroke="#16A34A" fill="#16A34A" fillOpacity={0.22} />
                <Area type="monotoneX" dataKey="FAIL" stackId="1" stroke="#DC2626" fill="#DC2626" fillOpacity={0.25} />
                <Area type="monotoneX" dataKey="PENDING" stackId="1" stroke="#D97706" fill="#D97706" fillOpacity={0.25} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Distribution Donut Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Pass / Fail Distribution</h2>
            <p className="text-xs text-slate-500">Current inspection record breakdown</p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            {pieData.map((d) => (
              <div key={d.name} className="flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Defect Categories + Critical Deviations Panel */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-2">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Defect Categories Breakdown</h2>
            <p className="text-xs text-slate-500">Non-conforming, borderline, and missing parameters</p>
          </div>
          {defectData.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No deviations recorded across current batches.</p>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={defectData} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={210}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#2563EB" radius={[0, 4, 4, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Critical Deviations Alert Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-red-600" aria-hidden="true" />
              Critical Deviations
            </h2>
            <span className="font-mono text-xs text-red-700">{criticalRecords.length} batches</span>
          </div>
          {criticalRecords.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No critical batches flagged.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {criticalRecords.map((rec) => {
                const topFail = rec.parameterResults.find((p) => p.severity === 'CRITICAL') ?? rec.parameterResults.find((p) => p.status === 'FAIL');
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onOpenInspection(rec.id)}
                    className="group flex w-full flex-col gap-1 py-3 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {rec.batchNumber}
                      </span>
                      <StatusBadge status={rec.approvalStatus} compact />
                    </div>
                    <p className="text-xs font-medium text-slate-700">{rec.productName}</p>
                    {topFail && (
                      <p className="font-mono text-[11px] text-red-700">
                        {topFail.label}: {topFail.actual} {topFail.unit} ({topFail.expectedDisplay})
                      </p>
                    )}
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 group-hover:underline">
                      Inspect validation details
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Recent Inspection Activity Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Inspection Activity</h2>
            <p className="text-xs text-slate-500">Click any row to open full deterministic validation drawer</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inspections')}
            className="whitespace-nowrap text-xs font-semibold text-blue-600 hover:underline"
          >
            View all records
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-2.5">Batch / ID</th>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Severity</th>
                <th className="px-5 py-2.5 text-right">Approval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentRecords.map((rec) => (
                <tr
                  key={rec.id}
                  className="cursor-pointer transition-colors hover:bg-slate-50"
                  onClick={() => onOpenInspection(rec.id)}
                >
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900">
                    {rec.batchNumber}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-slate-900">{rec.productName}</p>
                    <p className="font-mono text-[11px] text-slate-500">{rec.productId}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                    {rec.inspectionDate}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={rec.overallStatus} compact />
                  </td>
                  <td className="px-4 py-3">
                    <SeverityText severity={rec.maxSeverity} />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <StatusBadge status={rec.approvalStatus} compact />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
