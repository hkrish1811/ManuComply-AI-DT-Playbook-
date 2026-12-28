import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { InspectionRecord, ProductSpec } from '../types';
import {
  computeFailureRateByProduct,
  computeRecurringDeviations,
} from '../utils/validationEngine';
import { SeverityText, StatusBadge } from './StatusBadge';

export function AnalyticsView({
  records,
  specs,
  onOpenInspection,
}: {
  records: InspectionRecord[];
  specs: ProductSpec[];
  onOpenInspection: (id: string) => void;
}) {
  const productStats = useMemo(
    () => computeFailureRateByProduct(records, specs),
    [records, specs],
  );
  const recurring = useMemo(() => computeRecurringDeviations(records), [records]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Compliance Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Live product failure rates, recurring parameter deviations, and batch-wise performance computed directly from stored records.
        </p>
      </div>

      {/* 2 Bar Charts */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Failure Rate by Product (%)</h2>
          <p className="mb-4 text-xs text-slate-500">Percentage of batches failing tolerance limits per specification</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={productStats} margin={{ top: 8, right: 16, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Failure Rate']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="failureRate" fill="#DC2626" radius={[4, 4, 0, 0]} barSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Recurring Parameter Deviations</h2>
          <p className="mb-4 text-xs text-slate-500">Frequency of FAIL, WARNING, and MISSING events by parameter</p>
          {recurring.length === 0 ? (
            <p className="py-20 text-center text-sm text-slate-500">No parameter deviations recorded yet.</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={recurring} margin={{ top: 8, right: 16, left: -16, bottom: 32 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="parameter"
                    angle={-20}
                    textAnchor="end"
                    height={56}
                    tick={{ fontSize: 10, fill: '#475569' }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="failCount" name="FAIL" stackId="a" fill="#DC2626" barSize={24} />
                  <Bar dataKey="warningCount" name="WARNING" stackId="a" fill="#D97706" barSize={24} />
                  <Bar dataKey="missingCount" name="MISSING" stackId="a" fill="#64748B" barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Batch-Wise Quality Performance Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Batch-Wise Quality Performance</h2>
          <p className="text-xs text-slate-500">Click any batch row to inspect parameter-level deviation margins</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-5 py-2.5">Batch</th>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5 text-right">Pass</th>
                <th className="px-4 py-2.5 text-right">Fail</th>
                <th className="px-4 py-2.5 text-right">Warn</th>
                <th className="px-4 py-2.5 text-right">Missing</th>
                <th className="px-4 py-2.5">Outcome</th>
                <th className="px-5 py-2.5">Max Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((rec) => (
                <tr
                  key={rec.id}
                  onClick={() => onOpenInspection(rec.id)}
                  className="cursor-pointer transition-colors hover:bg-slate-50"
                >
                  <td className="px-5 py-3 font-mono font-semibold text-slate-900">{rec.batchNumber}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{rec.productName}</td>
                  <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums">{rec.passCount}</td>
                  <td className="px-4 py-3 text-right font-mono text-red-700 tabular-nums">{rec.failCount}</td>
                  <td className="px-4 py-3 text-right font-mono text-amber-700 tabular-nums">{rec.warningCount}</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">{rec.missingCount}</td>
                  <td className="px-4 py-3"><StatusBadge status={rec.overallStatus} compact /></td>
                  <td className="px-5 py-3"><SeverityText severity={rec.maxSeverity} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
