import { AlertTriangle, Check, ChevronRight, Lock, Send, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ApprovalStatus, InspectionRecord, UserAccount } from '../types';
import { ConfirmModal } from './ConfirmModal';
import { SeverityText, StatusBadge } from './StatusBadge';

const PIPELINE_STEPS = [
  'Uploaded',
  'Validated',
  'AI Summarized',
  'Inspector Submitted',
  'Manager Review',
  'Finalized',
];

const FILTER_TABS: ApprovalStatus[] = [
  'Pending Approval',
  'Draft',
  'Approved',
  'Rejected',
];

export function ApprovalCenterView({
  records,
  currentUser,
  onSubmitDraft,
  onDecideBatch,
  onOpenInspection,
}: {
  records: InspectionRecord[];
  currentUser: UserAccount;
  onSubmitDraft: (recordId: string) => void;
  onDecideBatch: (params: {
    recordId: string;
    decision: 'Approved' | 'Rejected';
    comment: string;
    concessionOverride: boolean;
  }) => void;
  onOpenInspection: (recordId: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<ApprovalStatus>('Pending Approval');
  const [modalState, setModalState] = useState<{
    record: InspectionRecord;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [comment, setComment] = useState('');
  const [concessionChecked, setConcessionChecked] = useState(false);

  const canReview = currentUser.role === 'Manager' || currentUser.role === 'Admin';

  const counts = useMemo(() => {
    const map: Record<ApprovalStatus, number> = {
      'Pending Approval': 0,
      Draft: 0,
      Approved: 0,
      Rejected: 0,
    };
    records.forEach((r) => {
      map[r.approvalStatus] += 1;
    });
    return map;
  }, [records]);

  const filtered = useMemo(
    () => records.filter((r) => r.approvalStatus === activeTab),
    [records, activeTab],
  );

  const requiresConcession =
    modalState?.decision === 'Approved' && modalState.record.overallStatus === 'FAIL';
  const commentValid = comment.trim().length >= 10;
  const confirmEnabled = commentValid && (!requiresConcession || concessionChecked);

  const openDecisionModal = (record: InspectionRecord, decision: 'Approved' | 'Rejected') => {
    setComment('');
    setConcessionChecked(false);
    setModalState({ record, decision });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Approval Workflow Center
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Role-gated batch disposition with mandatory justification comments and explicit Concession Override for failed batches.
        </p>
      </div>

      {/* 6-Step Visual Pipeline Header */}
      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white px-5 py-4">
        <div className="flex min-w-[720px] items-center justify-between gap-2">
          {PIPELINE_STEPS.map((step, idx) => (
            <div key={step} className="flex flex-1 items-center gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold ${
                    idx === 4
                      ? 'bg-blue-600 text-white'
                      : idx < 4
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className={`whitespace-nowrap text-xs font-semibold ${idx === 4 ? 'text-blue-700' : 'text-slate-700'}`}>
                  {step}
                </span>
              </div>
              {idx < PIPELINE_STEPS.length - 1 && (
                <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
      </section>

      {!canReview && (
        <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <Lock className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            Signed in as <strong>{currentUser.title}</strong>. You can submit Draft inspections for review, while Approve/Reject actions require a Quality Manager or Administrator role.
          </span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
        {FILTER_TABS.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{tab}</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                  active ? 'bg-slate-100 text-slate-700' : 'bg-slate-200/70 text-slate-600'
                }`}
              >
                {counts[tab]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Queue List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-14 text-center">
          <p className="text-sm font-medium text-slate-700">No batches in &ldquo;{activeTab}&rdquo;.</p>
          <p className="mt-1 text-xs text-slate-500">Switch tabs above to view other stages in the workflow.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((rec) => {
            const devParams = rec.parameterResults.filter((p) => p.status !== 'PASS');
            return (
              <div
                key={rec.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenInspection(rec.id)}
                      className="font-mono text-sm font-semibold text-blue-700 hover:underline"
                    >
                      {rec.batchNumber}
                    </button>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-sm font-semibold text-slate-900">{rec.productName}</span>
                    <StatusBadge status={rec.overallStatus} compact />
                    <SeverityText severity={rec.maxSeverity} />
                  </div>

                  <p className="font-mono text-xs text-slate-500">
                    {rec.productId} · Inspected {rec.inspectionDate} by {rec.inspectorName} · File: {rec.sourceFileName}
                  </p>

                  {devParams.length > 0 && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      {devParams.map((p) => (
                        <span
                          key={p.key}
                          className={`font-mono ${
                            p.status === 'FAIL' ? 'font-semibold text-red-700' : 'text-amber-700'
                          }`}
                        >
                          {p.label}: {p.actual === null ? 'MISSING' : `${p.actual} ${p.unit}`} ({p.status})
                        </span>
                      ))}
                    </div>
                  )}

                  {rec.decisionComment && (
                    <p className="text-xs text-slate-600">
                      <strong className="text-slate-800">{rec.decidedBy}:</strong> {rec.decisionComment}
                      {rec.concessionOverride && (
                        <span className="ml-2 font-mono text-[10px] font-semibold text-red-700">
                          [CONCESSION OVERRIDE]
                        </span>
                      )}
                    </p>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenInspection(rec.id)}
                    className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Details
                  </button>

                  {rec.approvalStatus === 'Draft' && (
                    <button
                      type="button"
                      onClick={() => onSubmitDraft(rec.id)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Submit for Review
                    </button>
                  )}

                  {rec.approvalStatus === 'Pending Approval' && canReview && (
                    <>
                      <button
                        type="button"
                        onClick={() => openDecisionModal(rec, 'Rejected')}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => openDecisionModal(rec, 'Approved')}
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold text-white ${
                          rec.overallStatus === 'FAIL'
                            ? 'bg-red-600 hover:bg-red-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {rec.overallStatus === 'FAIL' ? 'Approve (Override)' : 'Approve'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Decision Confirmation Modal with Concession Override Guardrail */}
      <ConfirmModal
        open={Boolean(modalState)}
        title={
          modalState
            ? `${modalState.decision === 'Approved' ? 'Approve' : 'Reject'} Batch ${modalState.record.batchNumber}`
            : ''
        }
        description={
          modalState
            ? `${modalState.record.productName} · Deterministic Outcome: ${modalState.record.overallStatus} (${modalState.record.maxSeverity})`
            : undefined
        }
        confirmLabel={
          modalState?.decision === 'Approved'
            ? requiresConcession
              ? 'Authorize Concession Override & Approve'
              : 'Confirm Approval'
            : 'Confirm Rejection'
        }
        confirmVariant={
          modalState?.decision === 'Rejected' || requiresConcession ? 'danger' : 'success'
        }
        confirmDisabled={!confirmEnabled}
        onCancel={() => setModalState(null)}
        onConfirm={() => {
          if (!modalState || !confirmEnabled) return;
          onDecideBatch({
            recordId: modalState.record.id,
            decision: modalState.decision,
            comment: comment.trim(),
            concessionOverride: requiresConcession && concessionChecked,
          });
          setModalState(null);
        }}
      >
        <div className="space-y-4">
          {requiresConcession && (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border-2 border-red-300 bg-red-50 p-3.5 text-xs text-red-900">
              <input
                type="checkbox"
                checked={concessionChecked}
                onChange={(e) => setConcessionChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-red-400 text-red-600 focus:ring-red-500"
              />
              <span>
                <strong className="flex items-center gap-1 font-semibold text-red-800">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Concession Override Required
                </strong>
                <span className="mt-1 block text-red-800/90">
                  This batch contains out-of-tolerance FAIL parameters ({modalState?.record.failCount}). I explicitly acknowledge the deviation and authorize release under engineering concession.
                </span>
              </span>
            </label>
          )}

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">
              Mandatory Justification Comment <span className="text-red-600">*</span>
            </span>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Enter compliance rationale (minimum 10 characters)..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
            <span
              className={`mt-1 block font-mono text-[11px] ${
                commentValid ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              {comment.trim().length}/10 characters minimum
            </span>
          </label>
        </div>
      </ConfirmModal>
    </div>
  );
}
