import type { InspectionRecord, ProductSpec } from '../types';

export const ALLOWED_EXTENSIONS = ['.csv', '.txt', '.json', '.pdf', '.xlsx', '.jpg', '.jpeg', '.png'];
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateUploadFile(file: { name: string; size: number }): {
  valid: boolean;
  error?: string;
  extension: string;
} {
  const lower = file.name.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const extension = dotIdx >= 0 ? lower.slice(dotIdx) : '';

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return {
      valid: false,
      extension,
      error: `Unsupported file type "${extension || 'unknown'}". Allowed: ${ALLOWED_EXTENSIONS.join(', ')}.`,
    };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      extension,
      error: `File exceeds the 10 MB maximum size limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`,
    };
  }

  return { valid: true, extension };
}

export interface ExtractedInspectionDraft {
  productId: string;
  batchNumber: string;
  inspectionDate: string;
  inspectorName: string;
  measurements: Record<string, number | null>;
  notes?: string;
}

export interface SampleDocument {
  id: string;
  label: string;
  description: string;
  fileName: string;
  fileType: string;
  content: string;
}

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: 'sample-shaft-fail',
    label: 'Steel Shaft Fail CSV',
    description: 'PRD-SHF-001 · Out-of-spec diameter (20.21 mm)',
    fileName: 'shaft_batch_B-2026-049.csv',
    fileType: 'text/csv',
    content: [
      'productId,PRD-SHF-001',
      'batchNumber,B-2026-049',
      'inspectionDate,2026-12-27',
      'inspectorName,Ananya Sharma',
      'parameter,value,unit',
      'diameter,20.21,mm',
      'length,150.14,mm',
      'hardness,63.0,HRC',
      'surfaceRoughness,1.3,μm',
    ].join('\n'),
  },
  {
    id: 'sample-pcb-json',
    label: 'PCB Inspection JSON',
    description: 'PRD-PCB-209 · Solder mask & impedance breach',
    fileName: 'pcb_batch_B-2026-215.json',
    fileType: 'application/json',
    content: JSON.stringify(
      {
        productId: 'PRD-PCB-209',
        batchNumber: 'B-2026-215',
        inspectionDate: '2026-12-26',
        inspectorName: 'Ananya Sharma',
        measurements: {
          boardThickness: 1.59,
          copperWeight: 0.99,
          solderMaskThickness: 12.2,
          traceImpedance: 56.8,
        },
        notes: 'Solder mask coating line 2 showed low viscosity during morning shift.',
      },
      null,
      2,
    ),
  },
  {
    id: 'sample-pipe-incomplete',
    label: 'Incomplete Pipe Sheet',
    description: 'PRD-PIP-312 · Missing hydrostatic pressure reading',
    fileName: 'pipe_batch_B-2026-315.txt',
    fileType: 'text/plain',
    content: [
      'Product ID: PRD-PIP-312',
      'Product Name: Seamless Industrial Steel Pipe',
      'Batch Number: B-2026-315',
      'Inspection Date: 2026-12-28',
      'Inspector: Ananya Sharma',
      'Outer Diameter: 114.42 mm',
      'Wall Thickness: 6.08 mm',
      'Hydrostatic Pressure: PENDING',
      'Ovality: 0.48 %',
    ].join('\n'),
  },
];

function matchProductByText(text: string, specs: ProductSpec[]): ProductSpec {
  const lower = text.toLowerCase();
  for (const spec of specs) {
    if (lower.includes(spec.id.toLowerCase()) || lower.includes(spec.name.toLowerCase())) {
      return spec;
    }
  }
  if (lower.includes('shaft')) return specs.find((s) => s.id === 'PRD-SHF-001') ?? specs[0];
  if (lower.includes('caliper') || lower.includes('brake')) return specs.find((s) => s.id === 'PRD-AUT-104') ?? specs[0];
  if (lower.includes('pcb') || lower.includes('impedance')) return specs.find((s) => s.id === 'PRD-PCB-209') ?? specs[0];
  if (lower.includes('pipe') || lower.includes('hydrostatic')) return specs.find((s) => s.id === 'PRD-PIP-312') ?? specs[0];
  if (lower.includes('bearing') || lower.includes('vibration')) return specs.find((s) => s.id === 'PRD-BRG-405') ?? specs[0];
  return specs[0];
}

function parseMaybeNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const cleaned = String(raw).trim();
  if (!cleaned || /^(null|n\/a|na|pending|missing|-|none)$/i.test(cleaned)) return null;
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

/**
 * Deterministic text/CSV/JSON extractor used for local preview & DEMO MODE fallback.
 */
export function parseDocumentTextLocally(
  text: string,
  specs: ProductSpec[],
  defaultInspector = 'Ananya Sharma',
): ExtractedInspectionDraft {
  const today = new Date().toISOString().slice(0, 10);

  // Try JSON first
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object') {
      const productIdCandidate = typeof parsed.productId === 'string' ? parsed.productId : '';
      const matchedSpec =
        specs.find((s) => s.id.toLowerCase() === productIdCandidate.toLowerCase()) ??
        matchProductByText(text, specs);

      const measurements: Record<string, number | null> = {};
      const sourceMeas =
        parsed.measurements && typeof parsed.measurements === 'object'
          ? (parsed.measurements as Record<string, unknown>)
          : parsed;

      for (const param of matchedSpec.parameters) {
        const direct = sourceMeas[param.key];
        const byLabel = sourceMeas[param.label];
        measurements[param.key] = parseMaybeNumber(direct !== undefined ? direct : byLabel);
      }

      return {
        productId: matchedSpec.id,
        batchNumber:
          typeof parsed.batchNumber === 'string' && parsed.batchNumber.trim()
            ? parsed.batchNumber.trim()
            : `B-${new Date().getFullYear()}-${Math.floor(500 + Math.random() * 400)}`,
        inspectionDate:
          typeof parsed.inspectionDate === 'string' && parsed.inspectionDate.trim()
            ? parsed.inspectionDate.trim()
            : today,
        inspectorName:
          typeof parsed.inspectorName === 'string' && parsed.inspectorName.trim()
            ? parsed.inspectorName.trim()
            : defaultInspector,
        measurements,
        notes: typeof parsed.notes === 'string' ? parsed.notes : undefined,
      };
    }
  } catch {
    // Fall through to CSV / key-value text parsing
  }

  const matchedSpec = matchProductByText(text, specs);
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let batchNumber = '';
  let inspectionDate = today;
  let inspectorName = defaultInspector;
  const measurements: Record<string, number | null> = {};
  for (const param of matchedSpec.parameters) {
    measurements[param.key] = null;
  }

  for (const line of lines) {
    const kv = line.includes(':') ? line.split(':') : line.split(',');
    if (kv.length < 2) continue;
    const rawKey = kv[0].trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const rawVal = kv[1].trim();

    if (rawKey.includes('batch')) batchNumber = rawVal;
    else if (rawKey.includes('date')) inspectionDate = rawVal.slice(0, 10) || today;
    else if (rawKey === 'inspector' || rawKey === 'inspectorname') inspectorName = rawVal || defaultInspector;
    else {
      for (const param of matchedSpec.parameters) {
        const normKey = param.key.toLowerCase().replace(/[^a-z0-9]/g, '');
        const normLabel = param.label.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (rawKey === normKey || rawKey === normLabel || rawKey.includes(normLabel) || normLabel.includes(rawKey)) {
          measurements[param.key] = parseMaybeNumber(rawVal);
        }
      }
    }
  }

  return {
    productId: matchedSpec.id,
    batchNumber: batchNumber || `B-${new Date().getFullYear()}-${Math.floor(500 + Math.random() * 400)}`,
    inspectionDate,
    inspectorName,
    measurements,
  };
}

export function buildCsvReport(record: InspectionRecord): string {
  const escapeCsv = (val: unknown) => {
    const s = String(val ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const rows: string[][] = [
    ['ManuComply AI Compliance Report Export'],
    ['Section A: Verified Deterministic Inspection Data'],
    ['Inspection ID', record.id],
    ['Product ID', record.productId],
    ['Product Name', record.productName],
    ['Batch Number', record.batchNumber],
    ['Inspection Date', record.inspectionDate],
    ['Inspector', record.inspectorName],
    ['Overall Status', record.overallStatus],
    ['Max Severity', record.maxSeverity],
    ['Approval Status', record.approvalStatus],
    ['Concession Override', record.concessionOverride ? 'YES' : 'NO'],
    [],
    ['Parameter', 'Expected Spec', 'Actual Value', 'Difference', 'Status', 'Severity', 'Rule Explanation'],
  ];

  for (const p of record.parameterResults) {
    rows.push([
      p.label,
      p.expectedDisplay,
      p.actual === null ? 'MISSING' : `${p.actual} ${p.unit}`,
      p.differenceDisplay,
      p.status,
      p.severity,
      p.ruleExplanation,
    ]);
  }

  rows.push([]);
  rows.push(['Section B: AI-Generated Advisory Recommendations (Non-Binding)']);
  if (record.aiAdvisory) {
    rows.push(['AI Mode', record.aiAdvisory.mode === 'live' ? `Live Gemini AI (${record.aiAdvisory.model})` : 'DEMO MODE (Simulated AI)']);
    rows.push(['Executive Summary', record.aiAdvisory.executiveSummary]);
    rows.push(['Deviation Analysis', record.aiAdvisory.deviationAnalysis]);
    rows.push(['Recommended Actions', record.aiAdvisory.recommendedActions.join(' | ')]);
    rows.push(['Disclaimer', record.aiAdvisory.disclaimer]);
  } else {
    rows.push(['Status', 'AI Advisory not yet generated.']);
  }

  return rows.map((row) => row.map(escapeCsv).join(',')).join('\n');
}

export function buildJsonAuditBundle(record: InspectionRecord): string {
  return JSON.stringify(
    {
      schemaVersion: '1.0',
      generatedBy: 'ManuComply AI',
      exportedAt: new Date().toISOString(),
      disclaimer:
        'Section A contains 100% deterministic tolerance calculations. Section B contains non-binding AI-generated advisory commentary. No regulatory certification (ISO/BIS/AS9102) is claimed.',
      sectionA_verifiedDeterministicData: {
        inspectionId: record.id,
        productId: record.productId,
        productName: record.productName,
        batchNumber: record.batchNumber,
        inspectionDate: record.inspectionDate,
        inspectorName: record.inspectorName,
        inspectorEmail: record.inspectorEmail,
        sourceFileName: record.sourceFileName,
        overallStatus: record.overallStatus,
        maxSeverity: record.maxSeverity,
        counts: {
          pass: record.passCount,
          fail: record.failCount,
          warning: record.warningCount,
          missing: record.missingCount,
        },
        parameterResults: record.parameterResults,
        approvalWorkflow: {
          status: record.approvalStatus,
          concessionOverride: record.concessionOverride,
          decidedBy: record.decidedBy ?? null,
          decidedAt: record.decidedAt ?? null,
          decisionComment: record.decisionComment ?? null,
          timeline: record.timeline,
        },
      },
      sectionB_aiAdvisory: record.aiAdvisory,
    },
    null,
    2,
  );
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
