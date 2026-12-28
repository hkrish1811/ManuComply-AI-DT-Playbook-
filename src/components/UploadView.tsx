import { AlertTriangle, Check, FileSpreadsheet, Loader2, UploadCloud } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { extractInspectionDocument } from '../services/aiService';
import type { AiMode, ProductSpec, UserAccount } from '../types';
import {
  ALLOWED_EXTENSIONS,
  SAMPLE_DOCUMENTS,
  validateUploadFile,
  type SampleDocument,
} from '../utils/documentParser';
import { AiModeBadge } from './StatusBadge';

export interface ValidatedSubmissionPayload {
  productId: string;
  batchNumber: string;
  inspectionDate: string;
  inspectorName: string;
  sourceFileName: string;
  sourceFileType: string;
  measurements: Record<string, number | null>;
}

export function UploadView({
  specs,
  currentUser,
  onValidateAndSave,
  onNotify,
}: {
  specs: ProductSpec[];
  currentUser: UserAccount;
  onValidateAndSave: (payload: ValidatedSubmissionPayload) => void;
  onNotify: (title: string, message: string, variant: 'success' | 'error' | 'warning' | 'info') => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [sourceFileName, setSourceFileName] = useState<string>('');
  const [sourceFileType, setSourceFileType] = useState<string>('');
  const [rawPreview, setRawPreview] = useState<string>('');
  const [extractionMode, setExtractionMode] = useState<AiMode | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | undefined>(undefined);

  // Verification form fields
  const [productId, setProductId] = useState<string>(specs[0]?.id ?? '');
  const [batchNumber, setBatchNumber] = useState<string>('');
  const [inspectionDate, setInspectionDate] = useState<string>(
    new Date().toISOString().slice(0, 10),
  );
  const [inspectorName, setInspectorName] = useState<string>(currentUser.name);
  const [measurementInputs, setMeasurementInputs] = useState<Record<string, string>>({});
  const [formLoaded, setFormLoaded] = useState(false);

  const activeSpec = specs.find((s) => s.id === productId) ?? specs[0];

  const applyExtractedDraft = (
    draft: {
      productId: string;
      batchNumber: string;
      inspectionDate: string;
      inspectorName: string;
      measurements: Record<string, number | null>;
    },
    fileName: string,
    fileType: string,
    previewText: string,
    mode: AiMode,
    reason?: string,
  ) => {
    const matched = specs.find((s) => s.id === draft.productId) ?? specs[0];
    setProductId(matched.id);
    setBatchNumber(draft.batchNumber);
    setInspectionDate(draft.inspectionDate || new Date().toISOString().slice(0, 10));
    setInspectorName(draft.inspectorName || currentUser.name);

    const nextInputs: Record<string, string> = {};
    for (const p of matched.parameters) {
      const val = draft.measurements[p.key];
      nextInputs[p.key] = val === null || val === undefined ? '' : String(val);
    }
    setMeasurementInputs(nextInputs);
    setSourceFileName(fileName);
    setSourceFileType(fileType);
    setRawPreview(previewText);
    setExtractionMode(mode);
    setFallbackReason(reason);
    setFormLoaded(true);
    setUploadError(null);
  };

  const handleLoadSample = async (sample: SampleDocument) => {
    setExtracting(true);
    setUploadError(null);
    const result = await extractInspectionDocument({
      fileName: sample.fileName,
      fileType: sample.fileType,
      textContent: sample.content,
      specs,
      defaultInspector: currentUser.name,
    });
    applyExtractedDraft(
      result.draft,
      sample.fileName,
      sample.fileType,
      sample.content,
      result.mode,
      result.fallbackReason,
    );
    setExtracting(false);
    onNotify(
      `Loaded ${sample.label}`,
      result.mode === 'live'
        ? 'Fields extracted using Live Gemini AI.'
        : 'Extracted in DEMO MODE (local deterministic parser). Review values before validating.',
      result.mode === 'live' ? 'success' : 'info',
    );
  };

  const processFile = async (file: File) => {
    const check = validateUploadFile(file);
    if (!check.valid) {
      setUploadError(check.error ?? 'Invalid file.');
      onNotify('Upload rejected', check.error ?? 'Unsupported file.', 'error');
      return;
    }

    setExtracting(true);
    setUploadError(null);

    try {
      const isTextLike = ['.csv', '.txt', '.json'].includes(check.extension);
      let textContent: string | undefined;
      let base64Data: string | undefined;

      if (isTextLike) {
        textContent = await file.text();
      } else {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i += 1) {
          binary += String.fromCharCode(bytes[i]);
        }
        base64Data = btoa(binary);
      }

      const result = await extractInspectionDocument({
        fileName: file.name,
        fileType: file.type || check.extension,
        textContent,
        base64Data,
        specs,
        defaultInspector: currentUser.name,
      });

      applyExtractedDraft(
        result.draft,
        file.name,
        file.type || check.extension,
        textContent ?? `Binary file uploaded: ${file.name} (${Math.round(file.size / 1024)} KB). Please verify extracted fields below.`,
        result.mode,
        result.fallbackReason,
      );
      onNotify(
        'Document extracted',
        result.mode === 'live'
          ? `Live Gemini AI extracted ${file.name}.`
          : `DEMO MODE parser loaded ${file.name}. Confirm values manually.`,
        result.mode === 'live' ? 'success' : 'warning',
      );
    } catch {
      setUploadError('Failed to read the selected file.');
      onNotify('Read error', 'Could not read the selected file.', 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleProductChange = (newId: string) => {
    setProductId(newId);
    const spec = specs.find((s) => s.id === newId);
    if (!spec) return;
    const resetInputs: Record<string, string> = {};
    spec.parameters.forEach((p) => {
      resetInputs[p.key] = measurementInputs[p.key] ?? '';
    });
    setMeasurementInputs(resetInputs);
  };

  const handleSubmitValidation = () => {
    if (!activeSpec) return;
    if (!batchNumber.trim()) {
      setUploadError('Batch number is required before running deterministic validation.');
      return;
    }

    const measurements: Record<string, number | null> = {};
    for (const param of activeSpec.parameters) {
      const raw = (measurementInputs[param.key] ?? '').trim();
      if (!raw) {
        measurements[param.key] = null;
      } else {
        const parsed = Number(raw);
        if (Number.isNaN(parsed) || !Number.isFinite(parsed)) {
          setUploadError(`Invalid numeric reading for ${param.label}. Leave blank if missing.`);
          return;
        }
        measurements[param.key] = parsed;
      }
    }

    onValidateAndSave({
      productId: activeSpec.id,
      batchNumber: batchNumber.trim(),
      inspectionDate: inspectionDate || new Date().toISOString().slice(0, 10),
      inspectorName: inspectorName.trim() || currentUser.name,
      sourceFileName: sourceFileName || 'manual_entry.csv',
      sourceFileType: sourceFileType || 'text/csv',
      measurements,
    });
  };

  const missingFieldCount = activeSpec
    ? activeSpec.parameters.filter((p) => !(measurementInputs[p.key] ?? '').trim()).length
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          AI Inspection Document Upload
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload an inspection sheet for structured extraction, verify readings manually, then run 100% deterministic tolerance validation.
        </p>
      </div>

      {/* Dropzone + Sample Loaders */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors xl:col-span-2 ${
            dragActive
              ? 'border-blue-500 bg-blue-50/60'
              : 'border-slate-300 bg-white hover:border-slate-400'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            {extracting ? (
              <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            ) : (
              <UploadCloud className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            {extracting ? 'Extracting inspection fields...' : 'Drop inspection document here'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Supports {ALLOWED_EXTENSIONS.join(', ')} · Maximum file size 10 MB
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_EXTENSIONS.join(',')}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={extracting}
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-600 disabled:opacity-50"
          >
            Browse Files
          </button>
        </div>

        {/* 1-Click Sample Loaders */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">1-Click Sample Loaders</h2>
          <p className="mt-1 text-xs text-slate-500">
            Test extraction and validation instantly without local files.
          </p>
          <div className="mt-4 space-y-2.5">
            {SAMPLE_DOCUMENTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={extracting}
                onClick={() => void handleLoadSample(sample)}
                className="flex w-full items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-blue-400 hover:bg-blue-50/40 disabled:opacity-50"
              >
                <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{sample.label}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{sample.description}</p>
                </div>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              const first = specs[0];
              const blank: Record<string, string> = {};
              first?.parameters.forEach((p) => {
                blank[p.key] = '';
              });
              setProductId(first?.id ?? '');
              setBatchNumber(`B-2026-${Math.floor(500 + Math.random() * 400)}`);
              setMeasurementInputs(blank);
              setSourceFileName('manual_entry.csv');
              setSourceFileType('text/csv');
              setRawPreview('');
              setExtractionMode(null);
              setFormLoaded(true);
              setUploadError(null);
            }}
            className="mt-3 w-full rounded-lg border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Enter Measurements Manually
          </button>
        </div>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Human Verification Form */}
      {formLoaded && activeSpec && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Human Verification Form
              </h2>
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                Source: {sourceFileName}
                {missingFieldCount > 0 && ` · ${missingFieldCount} missing reading(s) highlighted in amber`}
              </p>
            </div>
            {extractionMode && <AiModeBadge mode={extractionMode} />}
          </div>

          {extractionMode === 'demo' && fallbackReason && (
            <div className="border-b border-amber-200 bg-amber-50/70 px-6 py-2.5 text-xs text-amber-900">
              <strong className="font-semibold">Transparent Fallback:</strong> {fallbackReason}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">Official Product Specification</span>
                  <select
                    value={productId}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                  >
                    {specs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} — {s.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">Batch Number</span>
                  <input
                    type="text"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    placeholder="e.g. B-2026-049"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">Inspection Date</span>
                  <input
                    type="date"
                    value={inspectionDate}
                    onChange={(e) => setInspectionDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">Inspector Name</span>
                  <input
                    type="text"
                    value={inspectorName}
                    onChange={(e) => setInspectorName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                  />
                </label>
              </div>

              <div className="border-t border-slate-200 pt-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Measured Parameters ({activeSpec.parameters.length})
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Blank fields are preserved as <span className="font-mono font-semibold text-amber-800">MISSING</span> and place the batch in <span className="font-mono font-semibold text-amber-800">PENDING</span> state.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {activeSpec.parameters.map((param) => {
                    const value = measurementInputs[param.key] ?? '';
                    const isMissing = value.trim() === '';
                    return (
                      <label
                        key={param.key}
                        className={`block rounded-lg border p-3 ${
                          isMissing
                            ? 'border-amber-300 bg-amber-50/70'
                            : 'border-slate-200 bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-800">
                            {param.label}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {param.toleranceDisplay}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={value}
                            onChange={(e) =>
                              setMeasurementInputs((prev) => ({
                                ...prev,
                                [param.key]: e.target.value,
                              }))
                            }
                            placeholder="Missing / enter value"
                            className={`w-full rounded-md border bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 ${
                              isMissing ? 'border-amber-400 placeholder:text-amber-700/70' : 'border-slate-300'
                            }`}
                          />
                          <span className="w-10 shrink-0 font-mono text-xs text-slate-600">
                            {param.unit}
                          </span>
                        </div>
                        {isMissing && (
                          <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-amber-800">
                            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                            Field missing — will trigger PENDING review
                          </p>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={() => setFormLoaded(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Clear Form
                </button>
                <button
                  type="button"
                  onClick={handleSubmitValidation}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Validate Against Official Specifications
                </button>
              </div>
            </div>

            {/* Raw Document Preview */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-xs font-semibold text-slate-700">Raw Source Preview</h3>
              <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-slate-700">
                {rawPreview || 'Manual entry — no source file attached.'}
              </pre>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
