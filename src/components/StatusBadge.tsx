import { AlertTriangle, Check, X } from 'lucide-react';
import type { AiMode, ApprovalStatus, OverallStatus, ParameterStatus, SeverityLevel } from '../types';

export function StatusBadge({
  status,
  compact = false,
}: {
  status: OverallStatus | ParameterStatus | ApprovalStatus;
  compact?: boolean;
}) {
  const isPass = status === 'PASS' || status === 'Approved';
  const isFail = status === 'FAIL' || status === 'Rejected';
  const isWarn =
    status === 'WARNING' ||
    status === 'PENDING' ||
    status === 'MISSING' ||
    status === 'Pending Approval' ||
    status === 'Draft';

  if (isPass) {
    return (
      <span
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 font-semibold text-emerald-700 ${
          compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
        }`}
      >
        <Check className="h-3 w-3 shrink-0 stroke-[2.5]" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (isFail) {
    return (
      <span
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50 font-semibold text-red-700 ${
          compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
        }`}
      >
        <X className="h-3 w-3 shrink-0 stroke-[2.5]" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (isWarn) {
    const neutralDraft = status === 'Draft';
    return (
      <span
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border font-semibold ${
          neutralDraft
            ? 'border-slate-200 bg-slate-100 text-slate-700'
            : 'border-amber-200 bg-amber-50 text-amber-800'
        } ${compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'}`}
      >
        <AlertTriangle className="h-3 w-3 shrink-0 stroke-[2.2]" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  return <span className="text-xs text-slate-600">{status}</span>;
}

export function SeverityText({ severity }: { severity: SeverityLevel }) {
  if (severity === 'CRITICAL') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs font-semibold text-red-700">
        <X className="h-3 w-3 shrink-0" aria-hidden="true" />
        CRITICAL
      </span>
    );
  }
  if (severity === 'MAJOR') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs font-semibold text-amber-700">
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        MAJOR
      </span>
    );
  }
  if (severity === 'MINOR') {
    return <span className="whitespace-nowrap font-mono text-xs font-medium text-amber-700">MINOR</span>;
  }
  return <span className="whitespace-nowrap font-mono text-xs text-slate-500">NONE</span>;
}

export function AiModeBadge({ mode }: { mode: AiMode }) {
  if (mode === 'live') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
        Live Gemini AI
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
      <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
      DEMO MODE (Simulated AI)
    </span>
  );
}
