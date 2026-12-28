import { Download, Loader2, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { InspectionRecord, ProductSpec } from '../types';
import {
  buildCsvReport,
  buildJsonAuditBundle,
  downloadTextFile,
} from '../utils/documentParser';
import { formatValue } from '../utils/validationEngine';
import { AiModeBadge, SeverityText, StatusBadge } from './StatusBadge';

export function ReportsView({
  records,
  specs,
  selectedId,
  onSelectId,
  generatingAi,
  onRefreshAi,
  onRecordExported,
}: {
  records: InspectionRecord[];
  specs: ProductSpec[];
  selectedId: string;
  onSelectId: (id: string) => void;
  generatingAi: boolean;
  onRefreshAi: (record: InspectionRecord) => void;
  onRecordExported: (recordId: string, format: 'PDF' | 'CSV' | 'JSON') => void;
}) {
  const [activeId, setActiveId] = useState<string>(selectedId || records[0]?.id || '');

  useEffect(() => {
    if (selectedId) setActiveId(selectedId);
  }, [selectedId]);

  const record = records.find((r) => r.id === activeId) ?? records[0];
  const spec = specs.find((s) => s.id === record?.productId);

  if (!record) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <p className="text-sm text-slate-600">No inspection records available to generate a compliance report.</p>
      </div>
    );
  }

  const fails = record.parameterResults.filter((p) => p.status === 'FAIL');
  const warnings = record.parameterResults.filter((p) => p.status === 'WARNING');
  const missing = record.parameterResults.filter((p) => p.status === 'MISSING');

  const handlePrint = () => {
    onRecordExported(record.id, 'PDF');
    window.print();
  };

  const handleCsv = () => {
    downloadTextFile(
      `ManuComply_${record.batchNumber}_report.csv`,
      buildCsvReport(record),
      'text/csv;charset=utf-8',
    );
    onRecordExported(record.id, 'CSV');
  };

  const handleJson = () => {
    downloadTextFile(
      `ManuComply_${record.batchNumber}_audit_bundle.json`,
      buildJsonAuditBundle(record),
      'application/json;charset=utf-8',
    );
    onRecordExported(record.id, 'JSON');
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar (hidden when printing) */}
      <div className="no-print flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Automated Compliance Reports
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            16-section audit-ready report strictly separating verified deterministic data from non-binding AI advisory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={record.id}
            onChange={(e) => {
              setActiveId(e.target.value);
              onSelectId(e.target.value);
            }}
            aria-label="Select inspection record for compliance report"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
          >
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.batchNumber} — {r.productName} [{r.overallStatus}]
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={generatingAi}
            onClick={() => onRefreshAi(record)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {generatingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Refresh AI Summary
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save PDF
          </button>

          <button
            type="button"
            onClick={handleCsv}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            CSV / Excel
          </button>

          <button
            type="button"
            onClick={handleJson}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            JSON Bundle
          </button>
        </div>
      </div>

      {/* Formal 16-Section Printable Compliance Report */}
      <article className="print-only-container mx-auto max-w-5xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        {/* Report Header */}
        <header className="print-avoid-break flex flex-col justify-between gap-4 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start">
          <div>
            <div className="flex items-center gap-2 text-slate-900">
              <ShieldCheck className="h-5 w-5 text-blue-600" aria-hidden="true" />
              <span className="text-sm font-bold tracking-tight">ManuComply AI</span>
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Manufacturing Quality Compliance Report
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-600">
              Report Ref: RPT-{record.batchNumber} · Inspection ID: {record.id}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <div className="inline-flex items-center gap-2">
              <StatusBadge status={record.overallStatus} />
              <StatusBadge status={record.approvalStatus} />
            </div>
            <p className="mt-2 font-mono text-xs text-slate-500">
              Inspection Date: {record.inspectionDate}
            </p>
            <p className="font-mono text-[11px] text-slate-400">
              Exports Generated: {record.reportsGeneratedCount}
            </p>
          </div>
        </header>

        {/* SECTION A BANNER */}
        <div className="mt-6 border-b border-slate-300 pb-2">
          <h3 className="text-sm font-bold text-slate-900">
            Section A: Verified Deterministic Inspection Data
          </h3>
          <p className="text-xs text-slate-500">
            100% deterministic mathematical evaluation against registered product tolerances. Zero LLM calculation involved.
          </p>
        </div>

        {/* 1. Document Control & 2. Product Identification */}
        <div className="print-avoid-break mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section className="rounded-lg border border-slate-200 p-4 text-xs">
            <h4 className="font-semibold text-slate-900">01. Document Control</h4>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Source File</dt><dd className="font-mono text-slate-900">{record.sourceFileName}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Spec Revision</dt><dd className="font-mono text-slate-900">{spec?.revision ?? 'N/A'}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Generated At</dt><dd className="font-mono text-slate-900">{new Date().toISOString().slice(0, 16).replace('T', ' ')}</dd></div>
            </dl>
          </section>

          <section className="rounded-lg border border-slate-200 p-4 text-xs">
            <h4 className="font-semibold text-slate-900">02. Product & Batch Identification</h4>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Product Name</dt><dd className="font-semibold text-slate-900">{record.productName}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Product ID</dt><dd className="font-mono text-slate-900">{record.productId}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Batch Number</dt><dd className="font-mono font-semibold text-slate-900">{record.batchNumber}</dd></div>
            </dl>
          </section>
        </div>

        {/* 3. Inspector Info & 4. Overall Compliance Verdict */}
        <div className="print-avoid-break mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section className="rounded-lg border border-slate-200 p-4 text-xs">
            <h4 className="font-semibold text-slate-900">03. Inspection Ownership</h4>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Inspector</dt><dd className="text-slate-900">{record.inspectorName}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Email</dt><dd className="font-mono text-slate-900">{record.inspectorEmail}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Category</dt><dd className="text-slate-900">{spec?.category ?? 'General Manufacturing'}</dd></div>
            </dl>
          </section>

          <section className="rounded-lg border border-slate-200 p-4 text-xs">
            <h4 className="font-semibold text-slate-900">04. Deterministic Summary Verdict</h4>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Overall Outcome</dt><dd className="font-mono font-bold text-slate-900">{record.overallStatus}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Maximum Severity</dt><dd><SeverityText severity={record.maxSeverity} /></dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Checks Breakdown</dt><dd className="font-mono text-slate-900">{record.passCount}P / {record.failCount}F / {record.warningCount}W / {record.missingCount}M</dd></div>
            </dl>
          </section>
        </div>

        {/* 5. Official Specification Snapshot & 6. Quantitative Validation Matrix */}
        <section className="print-avoid-break mt-4">
          <h4 className="mb-2 text-xs font-semibold text-slate-900">
            05–06. Official Specification Snapshot & Quantitative Tolerance Validation Matrix
          </h4>
          <table className="w-full border-collapse border border-slate-200 text-left text-xs">
            <thead>
              <tr className="bg-slate-50 font-semibold text-slate-700">
                <th className="border border-slate-200 px-3 py-2">Parameter</th>
                <th className="border border-slate-200 px-3 py-2">Expected Tolerance</th>
                <th className="border border-slate-200 px-3 py-2 text-right">Measured Value</th>
                <th className="border border-slate-200 px-3 py-2">Delta / Margin</th>
                <th className="border border-slate-200 px-3 py-2">Status</th>
                <th className="border border-slate-200 px-3 py-2">Severity</th>
              </tr>
            </thead>
            <tbody>
              {record.parameterResults.map((p) => (
                <tr key={p.key}>
                  <td className="border border-slate-200 px-3 py-2 font-medium text-slate-900">{p.label}</td>
                  <td className="border border-slate-200 px-3 py-2 font-mono text-slate-700">{p.expectedDisplay}</td>
                  <td className="border border-slate-200 px-3 py-2 text-right font-mono font-semibold text-slate-900">
                    {formatValue(p.actual, p.decimals, p.unit)}
                  </td>
                  <td className="border border-slate-200 px-3 py-2 font-mono text-[11px] text-slate-700">
                    {p.differenceDisplay}
                  </td>
                  <td className="border border-slate-200 px-3 py-2">
                    <StatusBadge status={p.status} compact />
                  </td>
                  <td className="border border-slate-200 px-3 py-2">
                    <SeverityText severity={p.severity} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 7. Out-of-Tolerance Deviations, 8. Borderline Guardband, 9. Missing Fields */}
        <div className="print-avoid-break mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <section className="rounded-lg border border-slate-200 p-3.5 text-xs">
            <h4 className="font-semibold text-red-800">07. Out-of-Tolerance Failures ({fails.length})</h4>
            {fails.length === 0 ? (
              <p className="mt-1.5 text-slate-500">None recorded.</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-slate-700">
                {fails.map((f) => (
                  <li key={f.key} className="font-mono text-[11px]">
                    {f.label}: {formatValue(f.actual, f.decimals, f.unit)} ({f.severity})
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 p-3.5 text-xs">
            <h4 className="font-semibold text-amber-800">08. Borderline Warnings ({warnings.length})</h4>
            {warnings.length === 0 ? (
              <p className="mt-1.5 text-slate-500">None within 10% guardband.</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-slate-700">
                {warnings.map((w) => (
                  <li key={w.key} className="font-mono text-[11px]">
                    {w.label}: {formatValue(w.actual, w.decimals, w.unit)}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 p-3.5 text-xs">
            <h4 className="font-semibold text-amber-800">09. Missing Data Flags ({missing.length})</h4>
            {missing.length === 0 ? (
              <p className="mt-1.5 text-slate-500">All required parameters captured.</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-slate-700">
                {missing.map((m) => (
                  <li key={m.key} className="font-mono text-[11px]">
                    {m.label}: Missing (Req: {m.expectedDisplay})
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* 10. Concession Override Record */}
        <section className="print-avoid-break mt-4 rounded-lg border border-slate-200 p-4 text-xs">
          <h4 className="font-semibold text-slate-900">10. Concession Override & Deviation Disposition</h4>
          <p className="mt-1 text-slate-700">
            {record.concessionOverride
              ? `CONCESSION OVERRIDE AUTHORIZED by ${record.decidedBy ?? 'Unknown'} on ${record.decidedAt?.slice(0, 16).replace('T', ' ') ?? 'N/A'}. Mandatory rationale: "${record.decisionComment ?? ''}"`
              : record.overallStatus === 'FAIL'
                ? 'No concession override authorized. Failed batches must remain quarantined unless explicitly overridden by a Quality Manager or Administrator.'
                : 'Not applicable — no out-of-tolerance failure requiring concession override.'}
          </p>
        </section>

        {/* SECTION B BANNER */}
        <div className="print-avoid-break mt-8 flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Section B: AI-Generated Advisory Recommendations (Non-Binding)
            </h3>
            <p className="text-xs text-slate-500">
              Clearly separated from verified measurements above. Intended for engineering investigation support only.
            </p>
          </div>
          {record.aiAdvisory && <AiModeBadge mode={record.aiAdvisory.mode} />}
        </div>

        {/* 11-14 AI Advisory Sections */}
        {!record.aiAdvisory ? (
          <p className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
            AI advisory commentary has not been generated for this record yet. Click &ldquo;Refresh AI Summary&rdquo; above to append Section B recommendations.
          </p>
        ) : (
          <div className="print-avoid-break mt-4 space-y-3 text-xs">
            <section className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <h4 className="font-semibold text-slate-900">11. Executive Advisory Summary</h4>
              <p className="mt-1 leading-relaxed text-slate-700">{record.aiAdvisory.executiveSummary}</p>
            </section>
            <section className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <h4 className="font-semibold text-slate-900">12. Deviation Root-Cause Hypotheses</h4>
              <p className="mt-1 text-slate-700">{record.aiAdvisory.deviationAnalysis}</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-700">
                {record.aiAdvisory.probableRootCauses.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </section>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <section className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <h4 className="font-semibold text-slate-900">13. Corrective Action Considerations</h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                  {record.aiAdvisory.recommendedActions.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              </section>
              <section className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <h4 className="font-semibold text-slate-900">14. Follow-Up Inspection Plan</h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                  {record.aiAdvisory.followUpInspections.map((f, idx) => (
                    <li key={idx}>{f}</li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        )}

        {/* 15. Approval Timeline & 16. Manager Sign-Off & Regulatory Disclaimer */}
        <section className="print-avoid-break mt-6">
          <h4 className="mb-2 text-xs font-semibold text-slate-900">
            15. Immutable Workflow & Audit Trail
          </h4>
          <table className="w-full border-collapse border border-slate-200 text-left text-[11px]">
            <thead>
              <tr className="bg-slate-50 font-semibold text-slate-700">
                <th className="border border-slate-200 px-3 py-1.5">Timestamp</th>
                <th className="border border-slate-200 px-3 py-1.5">Action</th>
                <th className="border border-slate-200 px-3 py-1.5">User & Role</th>
                <th className="border border-slate-200 px-3 py-1.5">Comment</th>
              </tr>
            </thead>
            <tbody>
              {record.timeline.map((t) => (
                <tr key={t.id}>
                  <td className="whitespace-nowrap border border-slate-200 px-3 py-1.5 font-mono text-slate-600">
                    {t.timestamp.slice(0, 16).replace('T', ' ')}
                  </td>
                  <td className="whitespace-nowrap border border-slate-200 px-3 py-1.5 font-semibold text-slate-900">
                    {t.action}
                  </td>
                  <td className="whitespace-nowrap border border-slate-200 px-3 py-1.5 text-slate-700">
                    {t.actorName} ({t.actorRole})
                  </td>
                  <td className="border border-slate-200 px-3 py-1.5 text-slate-700">{t.comment}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="print-avoid-break mt-6 grid grid-cols-1 gap-4 border-t border-slate-300 pt-5 text-xs sm:grid-cols-2">
          <div>
            <h4 className="font-semibold text-slate-900">16. Manager Sign-Off</h4>
            <dl className="mt-2 space-y-1 text-slate-700">
              <div><span className="text-slate-500">Decision:</span> <strong className="font-mono">{record.approvalStatus}</strong></div>
              <div><span className="text-slate-500">Reviewer:</span> {record.decidedBy ?? 'Pending Manager Signature'}</div>
              <div><span className="text-slate-500">Date:</span> <span className="font-mono">{record.decidedAt?.slice(0, 16).replace('T', ' ') ?? '—'}</span></div>
              <div><span className="text-slate-500">Comment:</span> {record.decisionComment ?? '—'}</div>
            </dl>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-600">
            <strong className="text-slate-900">Regulatory & AI Disclaimer:</strong> This report does not claim ISO 9001, BIS, AS9102, or any third-party regulatory certification. Section A reflects verified deterministic math executed by ManuComply AI. Section B contains non-binding AI-generated advisory suggestions{record.aiAdvisory?.mode === 'demo' ? ' (currently rendered in DEMO MODE — Simulated AI).' : '.'}
          </div>
        </section>
      </article>
    </div>
  );
}
