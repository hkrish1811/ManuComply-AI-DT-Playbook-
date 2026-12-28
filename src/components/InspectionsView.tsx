import { FileText, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ApprovalStatus,
  InspectionRecord,
  OverallStatus,
  SeverityLevel,
} from '../types';
import { SeverityText, StatusBadge } from './StatusBadge';

export function InspectionsView({
  records,
  globalSearch,
  onOpenInspection,
  onOpenReport,
}: {
  records: InspectionRecord[];
  globalSearch: string;
  onOpenInspection: (id: string) => void;
  onOpenReport: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OverallStatus>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | SeverityLevel>('ALL');
  const [approvalFilter, setApprovalFilter] = useState<'ALL' | ApprovalStatus>('ALL');

  const combinedQuery = (query || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (statusFilter !== 'ALL' && r.overallStatus !== statusFilter) return false;
      if (severityFilter !== 'ALL' && r.maxSeverity !== severityFilter) return false;
      if (approvalFilter !== 'ALL' && r.approvalStatus !== approvalFilter) return false;
      if (combinedQuery) {
        const hay = `${r.id} ${r.batchNumber} ${r.productId} ${r.productName} ${r.inspectorName}`.toLowerCase();
        if (!hay.includes(combinedQuery)) return false;
      }
      return true;
    });
  }, [records, statusFilter, severityFilter, approvalFilter, combinedQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Inspection History
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Search, filter, and audit every deterministically validated batch record.
        </p>
      </div>

      {/* Multi-Filter Bar */}
      <section className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by ID, Product, Batch, Inspector..."
            aria-label="Filter inspections table"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | OverallStatus)}
          aria-label="Filter by validation status"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
        >
          <option value="ALL">All Validation Status</option>
          <option value="PASS">PASS</option>
          <option value="FAIL">FAIL</option>
          <option value="WARNING">WARNING</option>
          <option value="PENDING">PENDING</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | SeverityLevel)}
          aria-label="Filter by maximum severity"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
        >
          <option value="ALL">All Severity Levels</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="MAJOR">MAJOR</option>
          <option value="MINOR">MINOR</option>
          <option value="NONE">NONE</option>
        </select>

        <select
          value={approvalFilter}
          onChange={(e) => setApprovalFilter(e.target.value as 'ALL' | ApprovalStatus)}
          aria-label="Filter by approval status"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
        >
          <option value="ALL">All Approval States</option>
          <option value="Pending Approval">Pending Approval</option>
          <option value="Draft">Draft</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </section>

      {/* Results Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 text-xs text-slate-500">
          <span>
            Showing <strong className="font-mono text-slate-900">{filtered.length}</strong> of{' '}
            <strong className="font-mono text-slate-900">{records.length}</strong> inspections
          </span>
          {(query || statusFilter !== 'ALL' || severityFilter !== 'ALL' || approvalFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStatusFilter('ALL');
                setSeverityFilter('ALL');
                setApprovalFilter('ALL');
              }}
              className="font-semibold text-blue-600 hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-5 py-3">Batch / ID</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Inspector</th>
                <th className="px-4 py-3">Validation</th>
                <th className="px-4 py-3">Max Severity</th>
                <th className="px-4 py-3">Approval</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-sm text-slate-500">
                    No inspection records match the active filters.
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => (
                  <tr key={rec.id} className="transition-colors hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-mono font-semibold text-slate-900">{rec.batchNumber}</p>
                      <p className="font-mono text-[11px] text-slate-400">{rec.id}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{rec.productName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{rec.productId}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600 tabular-nums">
                      {rec.inspectionDate}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{rec.inspectorName}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rec.overallStatus} compact />
                    </td>
                    <td className="px-4 py-3">
                      <SeverityText severity={rec.maxSeverity} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rec.approvalStatus} compact />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenInspection(rec.id)}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenReport(rec.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-blue-700 hover:border-blue-300 hover:bg-blue-50"
                        >
                          <FileText className="h-3 w-3" aria-hidden="true" />
                          Report
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
