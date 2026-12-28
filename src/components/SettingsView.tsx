import { Lock, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type {
  AuditLogEntry,
  ProductSpec,
  RuleType,
  SpecParameter,
  UserAccount,
} from '../types';
import { ConfirmModal } from './ConfirmModal';

interface ParamDraft {
  label: string;
  unit: string;
  ruleType: RuleType;
  nominal: string;
  min: string;
  max: string;
  decimals: string;
}

const EMPTY_PARAM: ParamDraft = {
  label: '',
  unit: 'mm',
  ruleType: 'range',
  nominal: '',
  min: '',
  max: '',
  decimals: '2',
};

export function SettingsView({
  specs,
  auditLogs,
  currentUser,
  onAddSpec,
  onResetDemoData,
}: {
  specs: ProductSpec[];
  auditLogs: AuditLogEntry[];
  currentUser: UserAccount;
  onAddSpec: (spec: ProductSpec) => void;
  onResetDemoData: () => void;
}) {
  const isAdmin = currentUser.role === 'Admin';
  const [addOpen, setAddOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const [specId, setSpecId] = useState('');
  const [specName, setSpecName] = useState('');
  const [specCategory, setSpecCategory] = useState('Precision Machining');
  const [specRevision, setSpecRevision] = useState('Rev 1.0');
  const [params, setParams] = useState<ParamDraft[]>([{ ...EMPTY_PARAM }]);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSaveSpec = () => {
    const idTrim = specId.trim().toUpperCase();
    const nameTrim = specName.trim();
    if (!idTrim || !nameTrim) {
      setFormError('Product ID and Name are required.');
      return;
    }
    if (specs.some((s) => s.id.toUpperCase() === idTrim)) {
      setFormError(`Product ID "${idTrim}" already exists in the catalog.`);
      return;
    }

    const builtParams: SpecParameter[] = [];
    for (const p of params) {
      const label = p.label.trim();
      const unit = p.unit.trim() || 'unit';
      const decimals = Math.max(0, Math.min(4, Number(p.decimals) || 2));
      if (!label) continue;
      const key = label
        .toLowerCase()
        .replace(/[^a-z0-9]+(.)/g, (_, chr: string) => chr.toUpperCase())
        .replace(/[^a-zA-Z0-9]/g, '');

      if (p.ruleType === 'range') {
        const minVal = Number(p.min);
        const maxVal = Number(p.max);
        if (Number.isNaN(minVal) || Number.isNaN(maxVal) || minVal >= maxVal) {
          setFormError(`Invalid min/max range for "${label}".`);
          return;
        }
        const nominalVal = p.nominal.trim() ? Number(p.nominal) : undefined;
        const toleranceDisplay =
          nominalVal !== undefined && !Number.isNaN(nominalVal)
            ? `${nominalVal.toFixed(decimals)} ± ${((maxVal - minVal) / 2).toFixed(decimals)} ${unit}`
            : `${minVal.toFixed(decimals)}–${maxVal.toFixed(decimals)} ${unit}`;
        builtParams.push({
          key,
          label,
          unit,
          ruleType: 'range',
          nominal: nominalVal,
          min: minVal,
          max: maxVal,
          toleranceDisplay,
          decimals,
        });
      } else if (p.ruleType === 'min') {
        const minVal = Number(p.min);
        if (Number.isNaN(minVal)) {
          setFormError(`Enter a valid minimum value for "${label}".`);
          return;
        }
        builtParams.push({
          key,
          label,
          unit,
          ruleType: 'min',
          min: minVal,
          toleranceDisplay: `Min ${minVal.toFixed(decimals)} ${unit}`,
          decimals,
        });
      } else {
        const maxVal = Number(p.max);
        if (Number.isNaN(maxVal)) {
          setFormError(`Enter a valid maximum value for "${label}".`);
          return;
        }
        builtParams.push({
          key,
          label,
          unit,
          ruleType: 'max',
          max: maxVal,
          toleranceDisplay: `Max ${maxVal.toFixed(decimals)} ${unit}`,
          decimals,
        });
      }
    }

    if (builtParams.length === 0) {
      setFormError('Add at least one valid specification parameter.');
      return;
    }

    onAddSpec({
      id: idTrim,
      name: nameTrim,
      category: specCategory.trim() || 'General Manufacturing',
      revision: specRevision.trim() || 'Rev 1.0',
      referenceStandardNote: 'Internal Engineering Spec (No external certification claimed)',
      parameters: builtParams,
      createdAt: new Date().toISOString(),
    });

    setAddOpen(false);
    setSpecId('');
    setSpecName('');
    setParams([{ ...EMPTY_PARAM }]);
    setFormError(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Settings & Specification Catalog
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage official product tolerance specifications, review immutable system audit logs, and reset demo data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Product Specification
              </button>
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Demo Data
              </button>
            </>
          )}
        </div>
      </div>

      {!isAdmin && (
        <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <Lock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>
            Signed in as <strong>{currentUser.title}</strong>. Adding new product specifications and resetting demo data require the <strong>Administrator</strong> role.
          </span>
        </div>
      )}

      {/* Official Product Specification Catalog */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Official Product Specification Catalog ({specs.length})
        </h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {specs.map((spec) => (
            <div key={spec.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{spec.name}</h3>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    {spec.id} · {spec.revision} · {spec.category}
                  </p>
                </div>
              </div>
              <dl className="mt-3 divide-y divide-slate-100 border-t border-slate-100 text-xs">
                {spec.parameters.map((p) => (
                  <div key={p.key} className="flex items-center justify-between gap-2 py-2">
                    <dt className="font-medium text-slate-700">{p.label}</dt>
                    <dd className="font-mono text-slate-900 tabular-nums">{p.toleranceDisplay}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      {/* Immutable Audit Log */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Immutable System Audit Log</h2>
            <p className="text-xs text-slate-500">Chronological record of validations, submissions, approvals, overrides, and exports</p>
          </div>
          <span className="font-mono text-xs text-slate-500">{auditLogs.length} events</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-5 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Entity</th>
                <th className="px-5 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id} className="align-top">
                  <td className="whitespace-nowrap px-5 py-2.5 font-mono text-[11px] text-slate-500 tabular-nums">
                    {log.timestamp.slice(0, 16).replace('T', ' ')}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                    {log.actorName} <span className="text-slate-400">({log.actorRole})</span>
                  </td>
                  <td
                    className={`whitespace-nowrap px-4 py-2.5 font-mono text-[11px] font-semibold ${
                      log.severity === 'critical'
                        ? 'text-red-700'
                        : log.severity === 'warning'
                          ? 'text-amber-700'
                          : 'text-slate-800'
                    }`}
                  >
                    {log.action}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-slate-600">
                    {log.entityId}
                  </td>
                  <td className="px-5 py-2.5 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Product Spec Modal */}
      <ConfirmModal
        open={addOpen}
        title="Add Official Product Specification"
        description="New specifications become immediately available for document upload and deterministic validation."
        confirmLabel="Publish Specification"
        onCancel={() => {
          setAddOpen(false);
          setFormError(null);
        }}
        onConfirm={handleSaveSpec}
      >
        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1 text-xs">
          {formError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-slate-700">Product ID</span>
              <input
                type="text"
                value={specId}
                onChange={(e) => setSpecId(e.target.value)}
                placeholder="PRD-VLV-510"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-700">Revision</span>
              <input
                type="text"
                value={specRevision}
                onChange={(e) => setSpecRevision(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-slate-700">Product Name</span>
              <input
                type="text"
                value={specName}
                onChange={(e) => setSpecName(e.target.value)}
                placeholder="Hydraulic Control Valve"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-700">Category</span>
              <input
                type="text"
                value={specCategory}
                onChange={(e) => setSpecCategory(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5"
              />
            </label>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">Tolerance Parameters</span>
              <button
                type="button"
                onClick={() => setParams((prev) => [...prev, { ...EMPTY_PARAM }])}
                className="font-semibold text-blue-600 hover:underline"
              >
                + Add Parameter
              </button>
            </div>

            {params.map((p, idx) => (
              <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Label (e.g. Bore)"
                    value={p.label}
                    onChange={(e) =>
                      setParams((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Unit"
                    value={p.unit}
                    onChange={(e) =>
                      setParams((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, unit: e.target.value } : item)),
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                  />
                  <select
                    value={p.ruleType}
                    onChange={(e) =>
                      setParams((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, ruleType: e.target.value as RuleType } : item,
                        ),
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1"
                  >
                    <option value="range">Range (Min–Max)</option>
                    <option value="min">Minimum only</option>
                    <option value="max">Maximum only</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  {(p.ruleType === 'range' || p.ruleType === 'min') && (
                    <input
                      type="number"
                      step="any"
                      placeholder="Min"
                      value={p.min}
                      onChange={(e) =>
                        setParams((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, min: e.target.value } : item)),
                        )
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                    />
                  )}
                  {(p.ruleType === 'range' || p.ruleType === 'max') && (
                    <input
                      type="number"
                      step="any"
                      placeholder="Max"
                      value={p.max}
                      onChange={(e) =>
                        setParams((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, max: e.target.value } : item)),
                        )
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                    />
                  )}
                  {p.ruleType === 'range' && (
                    <input
                      type="number"
                      step="any"
                      placeholder="Nominal"
                      value={p.nominal}
                      onChange={(e) =>
                        setParams((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, nominal: e.target.value } : item)),
                        )
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                    />
                  )}
                  {params.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setParams((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Remove parameter"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </ConfirmModal>

      {/* Reset Demo Data Modal */}
      <ConfirmModal
        open={resetOpen}
        title="Reset Demo Data?"
        description="This clears your local changes and restores the original 5 product specifications, 9 inspection batches, and initial audit logs."
        confirmLabel="Restore Seed Dataset"
        confirmVariant="danger"
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          setResetOpen(false);
          onResetDemoData();
        }}
      />
    </div>
  );
}
