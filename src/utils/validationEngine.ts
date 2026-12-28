import type {
  InspectionRecord,
  OverallStatus,
  ParameterStatus,
  ParameterValidationResult,
  ProductSpec,
  SeverityLevel,
  SpecParameter,
} from '../types';

const SEVERITY_RANK: Record<SeverityLevel, number> = {
  NONE: 0,
  MINOR: 1,
  MAJOR: 2,
  CRITICAL: 3,
};

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatSigned(value: number, decimals: number, unit: string): string {
  const rounded = roundTo(value, decimals);
  const fixed = Math.abs(rounded).toFixed(decimals);
  if (rounded > 0) return `+${fixed} ${unit}`;
  if (rounded < 0) return `-${fixed} ${unit}`;
  return `${(0).toFixed(decimals)} ${unit}`;
}

export function formatValue(value: number | null, decimals: number, unit: string): string {
  if (value === null || !Number.isFinite(value)) return 'Missing';
  return `${roundTo(value, decimals).toFixed(decimals)} ${unit}`;
}

/**
 * 100% deterministic parameter tolerance validator.
 * Never uses AI or probabilistic logic.
 * Borderline WARNING threshold: <= 10% of tolerance half-band (for range) or <= 10% of limit (for min/max).
 */
export function validateParameter(
  param: SpecParameter,
  rawActual: number | null | undefined,
): ParameterValidationResult {
  const actual =
    rawActual === null || rawActual === undefined || Number.isNaN(Number(rawActual)) || !Number.isFinite(Number(rawActual))
      ? null
      : Number(rawActual);

  if (actual === null) {
    return {
      key: param.key,
      label: param.label,
      unit: param.unit,
      ruleType: param.ruleType,
      expectedDisplay: param.toleranceDisplay,
      nominal: param.nominal,
      min: param.min,
      max: param.max,
      actual: null,
      diffFromNominal: null,
      limitBreach: null,
      differenceDisplay: 'Data Missing',
      status: 'MISSING',
      severity: 'MINOR',
      ruleExplanation: `Measurement missing or unreadable. Expected ${param.toleranceDisplay}. Record must be completed before approval.`,
      decimals: param.decimals,
    };
  }

  let status: ParameterStatus = 'PASS';
  let severity: SeverityLevel = 'NONE';
  let diffFromNominal: number | null = null;
  let limitBreach: number | null = null;
  let differenceDisplay = 'Within Spec';
  let ruleExplanation = '';

  if (param.ruleType === 'range' && param.min !== undefined && param.max !== undefined) {
    const nominal = param.nominal !== undefined ? param.nominal : (param.min + param.max) / 2;
    const halfBand = Math.max((param.max - param.min) / 2, 1e-9);
    const warnMargin = halfBand * 0.1;

    diffFromNominal = roundTo(actual - nominal, param.decimals + 1);
    const lowerDist = actual - param.min;
    const upperDist = param.max - actual;

    if (actual > param.max) {
      status = 'FAIL';
      limitBreach = roundTo(actual - param.max, param.decimals + 1);
      const overrunRatio = limitBreach / halfBand;
      severity = overrunRatio >= 0.5 ? 'CRITICAL' : overrunRatio >= 0.2 ? 'MAJOR' : 'MINOR';
      differenceDisplay =
        param.nominal !== undefined
          ? `${formatSigned(diffFromNominal, param.decimals, param.unit)} (${formatSigned(limitBreach, param.decimals, param.unit)} over max)`
          : `${formatSigned(limitBreach, param.decimals, param.unit)} over max`;
      ruleExplanation = `Actual ${actual.toFixed(param.decimals)} ${param.unit} exceeds upper limit ${param.max.toFixed(param.decimals)} ${param.unit} by +${limitBreach.toFixed(param.decimals)} ${param.unit} (${Math.round(overrunRatio * 100)}% of half-tolerance).`;
    } else if (actual < param.min) {
      status = 'FAIL';
      limitBreach = roundTo(actual - param.min, param.decimals + 1);
      const overrunRatio = Math.abs(limitBreach) / halfBand;
      severity = overrunRatio >= 0.5 ? 'CRITICAL' : overrunRatio >= 0.2 ? 'MAJOR' : 'MINOR';
      differenceDisplay =
        param.nominal !== undefined
          ? `${formatSigned(diffFromNominal, param.decimals, param.unit)} (${formatSigned(limitBreach, param.decimals, param.unit)} below min)`
          : `${formatSigned(limitBreach, param.decimals, param.unit)} below min`;
      ruleExplanation = `Actual ${actual.toFixed(param.decimals)} ${param.unit} falls below lower limit ${param.min.toFixed(param.decimals)} ${param.unit} by ${limitBreach.toFixed(param.decimals)} ${param.unit} (${Math.round(overrunRatio * 100)}% of half-tolerance).`;
    } else {
      const closestEdge = Math.min(lowerDist, upperDist);
      const edgeLabel = upperDist <= lowerDist ? 'upper' : 'lower';
      const edgeLimit = upperDist <= lowerDist ? param.max : param.min;
      differenceDisplay =
        param.nominal !== undefined
          ? formatSigned(diffFromNominal, param.decimals, param.unit)
          : `${closestEdge.toFixed(param.decimals)} ${param.unit} margin`;

      if (closestEdge <= warnMargin + 1e-9) {
        status = 'WARNING';
        severity = 'MINOR';
        const pct = Math.max(0, Math.round((closestEdge / halfBand) * 100));
        ruleExplanation = `Within range but borderline: ${closestEdge.toFixed(Math.max(param.decimals, 3))} ${param.unit} from ${edgeLabel} limit ${edgeLimit.toFixed(param.decimals)} ${param.unit} (${pct}% margin ≤ 10% guardband).`;
      } else {
        status = 'PASS';
        severity = 'NONE';
        ruleExplanation = `Within official tolerance ${param.toleranceDisplay} with ${closestEdge.toFixed(param.decimals)} ${param.unit} margin to nearest limit.`;
      }
    }
  } else if (param.ruleType === 'max' && param.max !== undefined) {
    const limit = param.max;
    const warnMargin = Math.abs(limit) * 0.1;
    const delta = roundTo(actual - limit, param.decimals + 1);
    diffFromNominal = delta;

    if (actual > limit) {
      status = 'FAIL';
      limitBreach = delta;
      const overrunRatio = limitBreach / (Math.abs(limit) || 1);
      severity = overrunRatio >= 0.25 ? 'CRITICAL' : overrunRatio >= 0.1 ? 'MAJOR' : 'MINOR';
      differenceDisplay = `${formatSigned(limitBreach, param.decimals, param.unit)} over max`;
      ruleExplanation = `Actual ${actual.toFixed(param.decimals)} ${param.unit} exceeds maximum limit ${limit.toFixed(param.decimals)} ${param.unit} by +${limitBreach.toFixed(param.decimals)} ${param.unit} (${Math.round(overrunRatio * 100)}% over limit).`;
    } else {
      const margin = roundTo(limit - actual, param.decimals + 1);
      differenceDisplay = `${margin.toFixed(param.decimals)} ${param.unit} below max`;
      if (margin <= warnMargin + 1e-9) {
        status = 'WARNING';
        severity = 'MINOR';
        const pct = Math.max(0, Math.round((margin / (Math.abs(limit) || 1)) * 100));
        ruleExplanation = `Within max limit but borderline: ${margin.toFixed(Math.max(param.decimals, 3))} ${param.unit} below ${limit.toFixed(param.decimals)} ${param.unit} (${pct}% margin ≤ 10% guardband).`;
      } else {
        status = 'PASS';
        severity = 'NONE';
        ruleExplanation = `Passes maximum threshold ${param.toleranceDisplay} with ${margin.toFixed(param.decimals)} ${param.unit} headroom.`;
      }
    }
  } else if (param.ruleType === 'min' && param.min !== undefined) {
    const limit = param.min;
    const warnMargin = Math.abs(limit) * 0.1;
    const delta = roundTo(actual - limit, param.decimals + 1);
    diffFromNominal = delta;

    if (actual < limit) {
      status = 'FAIL';
      limitBreach = delta;
      const overrunRatio = Math.abs(limitBreach) / (Math.abs(limit) || 1);
      severity = overrunRatio >= 0.25 ? 'CRITICAL' : overrunRatio >= 0.1 ? 'MAJOR' : 'MINOR';
      differenceDisplay = `${formatSigned(limitBreach, param.decimals, param.unit)} below min`;
      ruleExplanation = `Actual ${actual.toFixed(param.decimals)} ${param.unit} is below minimum limit ${limit.toFixed(param.decimals)} ${param.unit} by ${Math.abs(limitBreach).toFixed(param.decimals)} ${param.unit} (${Math.round(overrunRatio * 100)}% shortfall).`;
    } else {
      const margin = roundTo(actual - limit, param.decimals + 1);
      differenceDisplay = `+${margin.toFixed(param.decimals)} ${param.unit} above min`;
      if (margin <= warnMargin + 1e-9) {
        status = 'WARNING';
        severity = 'MINOR';
        const pct = Math.max(0, Math.round((margin / (Math.abs(limit) || 1)) * 100));
        ruleExplanation = `Above minimum limit but borderline: ${margin.toFixed(Math.max(param.decimals, 3))} ${param.unit} above ${limit.toFixed(param.decimals)} ${param.unit} (${pct}% margin ≤ 10% guardband).`;
      } else {
        status = 'PASS';
        severity = 'NONE';
        ruleExplanation = `Meets minimum threshold ${param.toleranceDisplay} with +${margin.toFixed(param.decimals)} ${param.unit} headroom.`;
      }
    }
  }

  return {
    key: param.key,
    label: param.label,
    unit: param.unit,
    ruleType: param.ruleType,
    expectedDisplay: param.toleranceDisplay,
    nominal: param.nominal,
    min: param.min,
    max: param.max,
    actual,
    diffFromNominal,
    limitBreach,
    differenceDisplay,
    status,
    severity,
    ruleExplanation,
    decimals: param.decimals,
  };
}

export interface BatchValidationSummary {
  parameterResults: ParameterValidationResult[];
  overallStatus: OverallStatus;
  maxSeverity: SeverityLevel;
  passCount: number;
  failCount: number;
  warningCount: number;
  missingCount: number;
}

export function validateBatch(
  spec: ProductSpec,
  measurements: Record<string, number | null | undefined>,
): BatchValidationSummary {
  const parameterResults = spec.parameters.map((param) =>
    validateParameter(param, measurements[param.key] ?? null),
  );

  let passCount = 0;
  let failCount = 0;
  let warningCount = 0;
  let missingCount = 0;
  let maxSeverity: SeverityLevel = 'NONE';

  for (const res of parameterResults) {
    if (res.status === 'PASS') passCount += 1;
    else if (res.status === 'FAIL') failCount += 1;
    else if (res.status === 'WARNING') warningCount += 1;
    else if (res.status === 'MISSING') missingCount += 1;

    if (SEVERITY_RANK[res.severity] > SEVERITY_RANK[maxSeverity]) {
      maxSeverity = res.severity;
    }
  }

  let overallStatus: OverallStatus = 'PASS';
  if (failCount > 0) overallStatus = 'FAIL';
  else if (missingCount > 0) overallStatus = 'PENDING';
  else if (warningCount > 0) overallStatus = 'WARNING';

  return {
    parameterResults,
    overallStatus,
    maxSeverity,
    passCount,
    failCount,
    warningCount,
    missingCount,
  };
}

export interface DashboardKpis {
  totalInspections: number;
  passed: number;
  failed: number;
  pending: number;
  warning: number;
  complianceRate: number;
  criticalDeviations: number;
  reportsGenerated: number;
  pendingApprovals: number;
}

export function computeKpis(records: InspectionRecord[]): DashboardKpis {
  const totalInspections = records.length;
  const passed = records.filter((r) => r.overallStatus === 'PASS').length;
  const failed = records.filter((r) => r.overallStatus === 'FAIL').length;
  const pending = records.filter((r) => r.overallStatus === 'PENDING').length;
  const warning = records.filter((r) => r.overallStatus === 'WARNING').length;
  const complianceRate =
    totalInspections === 0 ? 0 : roundTo((passed / totalInspections) * 100, 1);
  const criticalDeviations = records.reduce(
    (sum, r) => sum + r.parameterResults.filter((p) => p.severity === 'CRITICAL').length,
    0,
  );
  const reportsGenerated = records.reduce((sum, r) => sum + r.reportsGeneratedCount, 0);
  const pendingApprovals = records.filter((r) => r.approvalStatus === 'Pending Approval').length;

  return {
    totalInspections,
    passed,
    failed,
    pending,
    warning,
    complianceRate,
    criticalDeviations,
    reportsGenerated,
    pendingApprovals,
  };
}

export interface TrendPoint {
  date: string;
  PASS: number;
  FAIL: number;
  PENDING: number;
}

export function computeTrendSeries(records: InspectionRecord[]): TrendPoint[] {
  const grouped = new Map<string, TrendPoint>();
  const sorted = [...records].sort((a, b) => a.inspectionDate.localeCompare(b.inspectionDate));
  for (const r of sorted) {
    const key = r.inspectionDate;
    const entry = grouped.get(key) ?? { date: key, PASS: 0, FAIL: 0, PENDING: 0 };
    if (r.overallStatus === 'PASS') entry.PASS += 1;
    else if (r.overallStatus === 'FAIL') entry.FAIL += 1;
    else entry.PENDING += 1;
    grouped.set(key, entry);
  }
  return Array.from(grouped.values());
}

export interface CategoryBreakdownItem {
  category: string;
  count: number;
}

export function computeDefectCategories(records: InspectionRecord[]): CategoryBreakdownItem[] {
  const counts = new Map<string, number>();
  for (const r of records) {
    for (const p of r.parameterResults) {
      if (p.status === 'FAIL' || p.status === 'WARNING' || p.status === 'MISSING') {
        const key = `${p.label} (${p.status})`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  return Array.from(counts.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 7);
}

export interface ProductFailureStat {
  productId: string;
  productName: string;
  shortName: string;
  totalBatches: number;
  failedBatches: number;
  warningBatches: number;
  failureRate: number;
}

export function computeFailureRateByProduct(
  records: InspectionRecord[],
  specs: ProductSpec[],
): ProductFailureStat[] {
  return specs.map((spec) => {
    const matching = records.filter((r) => r.productId === spec.id);
    const totalBatches = matching.length;
    const failedBatches = matching.filter((r) => r.overallStatus === 'FAIL').length;
    const warningBatches = matching.filter((r) => r.overallStatus === 'WARNING').length;
    const failureRate =
      totalBatches === 0 ? 0 : roundTo((failedBatches / totalBatches) * 100, 1);
    return {
      productId: spec.id,
      productName: spec.name,
      shortName: spec.id,
      totalBatches,
      failedBatches,
      warningBatches,
      failureRate,
    };
  });
}

export interface RecurringDeviationStat {
  parameter: string;
  failCount: number;
  warningCount: number;
  missingCount: number;
  total: number;
}

export function computeRecurringDeviations(records: InspectionRecord[]): RecurringDeviationStat[] {
  const map = new Map<string, RecurringDeviationStat>();
  for (const r of records) {
    for (const p of r.parameterResults) {
      if (p.status === 'PASS') continue;
      const entry = map.get(p.label) ?? {
        parameter: p.label,
        failCount: 0,
        warningCount: 0,
        missingCount: 0,
        total: 0,
      };
      if (p.status === 'FAIL') entry.failCount += 1;
      else if (p.status === 'WARNING') entry.warningCount += 1;
      else if (p.status === 'MISSING') entry.missingCount += 1;
      entry.total += 1;
      map.set(p.label, entry);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

/**
 * Generates a strictly grounded deterministic fallback advisory clearly tagged DEMO MODE.
 */
export function buildSimulatedAdvisory(
  record: Pick<InspectionRecord, 'productName' | 'productId' | 'batchNumber' | 'overallStatus' | 'parameterResults' | 'maxSeverity'>,
  fallbackReason?: string,
) {
  const fails = record.parameterResults.filter((p) => p.status === 'FAIL');
  const warnings = record.parameterResults.filter((p) => p.status === 'WARNING');
  const missing = record.parameterResults.filter((p) => p.status === 'MISSING');

  if (fails.length > 0) {
    const first = fails[0];
    const failSummary = fails
      .map((f) => `${f.label} (${f.actual} ${f.unit} vs ${f.expectedDisplay}, ${f.severity})`)
      .join('; ');
    return {
      mode: 'demo' as const,
      model: 'simulated-deterministic-grounding',
      generatedAt: new Date().toISOString(),
      executiveSummary: `Batch ${record.batchNumber} (${record.productName}) recorded ${fails.length} out-of-tolerance parameter(s) with maximum severity ${record.maxSeverity}. Immediate quarantine and manager review are required before any release.`,
      deviationAnalysis: `Deterministic validation flagged: ${failSummary}. Primary driver is ${first.label}, which measured ${formatValue(first.actual, first.decimals, first.unit)} (${first.differenceDisplay}).${warnings.length > 0 ? ` Additionally, ${warnings.length} parameter(s) sit within the 10% borderline guardband.` : ''}`,
      probableRootCauses: [
        `Tooling wear, fixture drift, or calibration offset affecting ${first.label} control on the production line.`,
        fails.length > 1
          ? `Multi-parameter drift across ${fails.map((f) => f.label).join(' and ')} suggests upstream process parameter shift (thermal cycle, material lot variance, or coating/assembly setup).`
          : `Upstream incoming raw-material variation or uncompensated thermal expansion during the ${record.batchNumber} run.`,
        `Delayed in-process sampling interval allowing out-of-spec drift prior to end-of-line check.`,
      ],
      recommendedActions: [
        `Quarantine Batch ${record.batchNumber} in the non-conforming material (MRB) hold area immediately.`,
        `Perform 100% re-inspection of ${fails.map((f) => f.label).join(', ')} on a calibrated secondary gauge to rule out measurement system error.`,
        `Halt line setup adjustment until machine offset/calibration verification passes on a first-article sample.`,
      ],
      followUpInspections: [
        `Run gauge repeatability & reproducibility (GR&R) check on the instrument used for ${first.label}.`,
        `Inspect adjacent preceding and succeeding batches for drift trends toward the ${first.expectedDisplay} boundary.`,
      ],
      disclaimer:
        'DEMO MODE (Simulated AI): Advisory commentary generated deterministically from verified inspection data because a live Gemini API response was unavailable. Verify all corrective actions with qualified engineering personnel.',
      fallbackReason,
    };
  }

  if (missing.length > 0) {
    return {
      mode: 'demo' as const,
      model: 'simulated-deterministic-grounding',
      generatedAt: new Date().toISOString(),
      executiveSummary: `Batch ${record.batchNumber} (${record.productName}) is INCOMPLETE and held in PENDING state due to ${missing.length} missing measurement(s): ${missing.map((m) => m.label).join(', ')}.`,
      deviationAnalysis: `All captured parameters meet official limits, but approval cannot proceed until missing required readings (${missing.map((m) => `${m.label} [${m.expectedDisplay}]`).join(', ')}) are recorded and deterministically validated.`,
      probableRootCauses: [
        `Test record exported prior to completion of downstream station (${missing.map((m) => m.label).join(', ')}).`,
        `Data transcription omission or OCR extraction gap from source inspection sheet.`,
      ],
      recommendedActions: [
        `Retrieve raw test certificate for ${missing.map((m) => m.label).join(', ')} or schedule the missing inspection step.`,
        `Update the measurement fields and re-run deterministic specification validation before submitting for approval.`,
      ],
      followUpInspections: [
        `Verify completeness check at end-of-line traveler handoff for ${record.productId}.`,
      ],
      disclaimer:
        'DEMO MODE (Simulated AI): Advisory commentary generated deterministically from verified inspection data. No regulatory certification is implied.',
      fallbackReason,
    };
  }

  if (warnings.length > 0) {
    return {
      mode: 'demo' as const,
      model: 'simulated-deterministic-grounding',
      generatedAt: new Date().toISOString(),
      executiveSummary: `Batch ${record.batchNumber} (${record.productName}) passes nominal tolerances but triggers ${warnings.length} borderline WARNING(s) inside the 10% safety guardband.`,
      deviationAnalysis: `Borderline parameters: ${warnings.map((w) => `${w.label} at ${formatValue(w.actual, w.decimals, w.unit)} (${w.expectedDisplay})`).join('; ')}. While technically within limits, trend proximity increases risk of future lot escapes.`,
      probableRootCauses: [
        `Gradual process centering drift approaching the upper/lower specification limit.`,
        `Normal tool wear nearing scheduled replacement threshold.`,
      ],
      recommendedActions: [
        `Approve only with heightened SPC monitoring or request secondary witness sample verification.`,
        `Schedule preventive maintenance / tool offset re-centering before the next batch run.`,
      ],
      followUpInspections: [
        `Increase sampling frequency on the next 3 consecutive batches for ${warnings.map((w) => w.label).join(', ')}.`,
      ],
      disclaimer:
        'DEMO MODE (Simulated AI): Advisory commentary generated deterministically from verified inspection data. No regulatory certification is implied.',
      fallbackReason,
    };
  }

  return {
    mode: 'demo' as const,
    model: 'simulated-deterministic-grounding',
    generatedAt: new Date().toISOString(),
    executiveSummary: `Batch ${record.batchNumber} (${record.productName}) satisfies all ${record.parameterResults.length} deterministic specification checks with zero deviations or borderline warnings.`,
    deviationAnalysis: `Every inspected parameter sits comfortably outside the 10% guardband margin relative to official limits.`,
    probableRootCauses: [`Process remains well-centered and stable within defined operating windows.`],
    recommendedActions: [
      `Eligible for standard release approval workflow by Quality Manager or Administrator.`,
      `Retain batch record for routine statistical process control (SPC) trend tracking.`,
    ],
    followUpInspections: [`Maintain standard periodic sampling cadence for ${record.productId}.`],
    disclaimer:
      'DEMO MODE (Simulated AI): Advisory commentary generated deterministically from verified inspection data. No regulatory certification is implied.',
    fallbackReason,
  };
}
