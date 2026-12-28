import {
  Bot,
  Clock,
  FileText,
  Loader2,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import type { InspectionRecord, UserAccount } from '../types';
import { formatValue } from '../utils/validationEngine';
import { AiModeBadge, SeverityText, StatusBadge } from './StatusBadge';

export function InspectionDetailDrawer({
  record,
  currentUser,
  generatingAi,
  onClose,
  onGenerateAi,
  onOpenReport,
  onSubmitDraft,
  onGoToApprovals,
}: {
  record: InspectionRecord | null;
  currentUser: UserAccount;
  generatingAi: boolean;
  onClose: () => void;
  onGenerateAi: (record: InspectionRecord) => void;
  onOpenReport: (recordId: string) => void;
  onSubmitDraft: (recordId: string) => void;
  onGoToApprovals: () => void;
}) {
  if (!record) return null;

  const canReview = currentUser.role === 'Manager' || currentUser.role === 'Admin';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      <button
        type="button"
        aria-label="Close inspection details"
        className="flex-1 cursor-default"
        onClick={onClose}
      />

      <aside className="flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="drawer-title" className="truncate text-lg font-semibold text-slate-900">
                {record.productName}
              </h2>
              <StatusBadge status={record.overallStatus} compact />
            </div>
            <p className="mt-1 font-mono text-xs text-slate-500">
              Batch {record.batchNumber} · {record.id} · {record.productId} · {record.inspectionDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close detail drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Summary Metadata Strip */}
          <dl className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-slate-500">Inspector</dt>
              <dd className="mt-1 font-semibold text-slate-900">{record.inspectorName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Max Severity</dt>
              <dd className="mt-1">
                <SeverityText severity={record.maxSeverity} />
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Approval Status</dt>
              <dd className="mt-1">
                <StatusBadge status={record.approvalStatus} compact />
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Source File</dt>
              <dd className="mt-1 truncate font-mono text-slate-800" title={record.sourceFileName}>
                {record.sourceFileName}
              </dd>
            </div>
          </dl>

          {/* Deterministic Validation Table */}
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Section A: Deterministic Tolerance Validation
              </h3>
              <span className="font-mono text-xs text-slate-500">
                {record.passCount} Pass · {record.failCount} Fail · {record.warningCount} Warn · {record.missingCount} Missing
              </span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-3.5 py-2.5">Parameter</th>
                    <th className="px-3 py-2.5">Expected Spec</th>
                    <th className="px-3 py-2.5 text-right">Actual</th>
                    <th className="px-3 py-2.5">Difference</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {record.parameterResults.map((p) => (
                    <tr key={p.key} className="align-top">
                      <td className="px-3.5 py-3">
                        <p className="font-semibold text-slate-900">{p.label}</p>
                        <p className="mt-0.5 max-w-xs text-[11px] leading-snug text-slate-500">
                          {p.ruleExplanation}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-slate-700 tabular-nums">
                        {p.expectedDisplay}
                      </td>
                      <td
                        className={`whitespace-nowrap px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                          p.status === 'FAIL'
                            ? 'text-red-700'
                            : p.status === 'WARNING' || p.status === 'MISSING'
                              ? 'text-amber-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {formatValue(p.actual, p.decimals, p.unit)}
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-slate-700 tabular-nums">
                        {p.differenceDisplay}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={p.status} compact />
                      </td>
                      <td className="px-3.5 py-3">
                        <SeverityText severity={p.severity} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* AI-Generated Advisory Card */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Section B: AI-Generated Advisory
                </h3>
                {record.aiAdvisory && <AiModeBadge mode={record.aiAdvisory.mode} />}
              </div>
              <button
                type="button"
                disabled={generatingAi}
                onClick={() => onGenerateAi(record)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-blue-400 hover:text-blue-700 disabled:opacity-50"
              >
                {generatingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {record.aiAdvisory ? 'Regenerate Analysis' : 'Generate AI Analysis'}
              </button>
            </div>

            {!record.aiAdvisory ? (
              <p className="mt-3 text-xs text-slate-600">
                No AI advisory summary has been generated for this batch yet. Click &ldquo;Generate AI Analysis&rdquo; to request root-cause hypotheses and corrective actions grounded in the verified measurements above.
              </p>
            ) : (
              <div className="mt-4 space-y-3 text-xs text-slate-700">
                <p className="leading-relaxed text-slate-900">{record.aiAdvisory.executiveSummary}</p>
                <p className="leading-relaxed">{record.aiAdvisory.deviationAnalysis}</p>

                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                  <div>
                    <h4 className="font-semibold text-slate-900">Probable Root Causes</h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                      {record.aiAdvisory.probableRootCauses.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900">Recommended Actions</h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                      {record.aiAdvisory.recommendedActions.map((a, idx) => (
                        <li key={idx}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <p className="border-t border-slate-200 pt-2.5 text-[11px] text-slate-500">
                  {record.aiAdvisory.disclaimer}
                </p>
              </div>
            )}
          </section>

          {/* Approval & Audit Timeline */}
          <section>
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Approval & Audit Timeline
            </h3>
            <ol className="space-y-3 border-t border-slate-200 pt-3">
              {record.timeline.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-col gap-1 border-b border-slate-100 pb-3 text-xs last:border-b-0 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-slate-900">{event.action}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-600">
                        {event.actorName} ({event.actorRole})
                      </span>
                      {event.concessionOverride && (
                        <span className="font-mono text-[10px] font-semibold text-red-700">
                          CONCESSION OVERRIDE
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-slate-600">{event.comment}</p>
                  </div>
                  <time className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                    {event.timestamp.replace('T', ' ').slice(0, 16)}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={() => onOpenReport(record.id)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Open Compliance Report
          </button>

          <div className="flex items-center gap-2">
            {record.approvalStatus === 'Draft' && (
              <button
                type="button"
                onClick={() => onSubmitDraft(record.id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Submit for Review
              </button>
            )}
            {record.approvalStatus === 'Pending Approval' && canReview && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToApprovals();
                }}
                className="whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
              >
                Review in Approval Center
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
