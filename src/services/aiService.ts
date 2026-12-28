import type {
  AiAdvisory,
  AiMode,
  ChatMessage,
  InspectionRecord,
  ProductSpec,
} from '../types';
import {
  parseDocumentTextLocally,
  type ExtractedInspectionDraft,
} from '../utils/documentParser';
import {
  buildSimulatedAdvisory,
  computeKpis,
  formatValue,
} from '../utils/validationEngine';

export interface ExtractionResult {
  mode: AiMode;
  model: string;
  draft: ExtractedInspectionDraft;
  fallbackReason?: string;
}

export async function extractInspectionDocument(params: {
  fileName: string;
  fileType: string;
  textContent?: string;
  base64Data?: string;
  specs: ProductSpec[];
  defaultInspector: string;
}): Promise<ExtractionResult> {
  try {
    const res = await fetch('/api/ai/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: params.fileName,
        fileType: params.fileType,
        textContent: params.textContent,
        base64Data: params.base64Data,
        specs: params.specs,
      }),
    });

    if (res.ok) {
      const payload = (await res.json()) as {
        mode: AiMode;
        model: string;
        data?: ExtractedInspectionDraft;
        fallbackReason?: string;
      };
      if (payload.mode === 'live' && payload.data) {
        return {
          mode: 'live',
          model: payload.model,
          draft: payload.data,
        };
      }
      const localDraft = parseDocumentTextLocally(
        params.textContent || `${params.fileName}`,
        params.specs,
        params.defaultInspector,
      );
      return {
        mode: 'demo',
        model: payload.model || 'local-parser',
        draft: localDraft,
        fallbackReason: payload.fallbackReason || 'Live Gemini extraction unavailable; used local deterministic parser.',
      };
    }
  } catch {
    // Fall through to transparent local demo mode
  }

  return {
    mode: 'demo',
    model: 'local-parser',
    draft: parseDocumentTextLocally(
      params.textContent || `${params.fileName}`,
      params.specs,
      params.defaultInspector,
    ),
    fallbackReason: 'Could not reach AI extraction service; used local deterministic parser.',
  };
}

export async function generateInspectionAdvisory(record: InspectionRecord): Promise<AiAdvisory> {
  try {
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ record }),
    });

    if (res.ok) {
      const payload = (await res.json()) as {
        mode: AiMode;
        model: string;
        advisory?: AiAdvisory;
        fallbackReason?: string;
      };
      if (payload.mode === 'live' && payload.advisory) {
        return payload.advisory;
      }
      return buildSimulatedAdvisory(record, payload.fallbackReason);
    }
  } catch {
    // Transparent fallback
  }

  return buildSimulatedAdvisory(record, 'Could not reach Gemini advisory endpoint.');
}

function buildGroundedDemoChatAnswer(
  question: string,
  selectedRecord: InspectionRecord | null,
  allRecords: InspectionRecord[],
): string {
  const q = question.toLowerCase();

  if (!selectedRecord) {
    const kpis = computeKpis(allRecords);
    const criticalBatches = allRecords.filter((r) => r.maxSeverity === 'CRITICAL');
    const pendingList = allRecords.filter((r) => r.approvalStatus === 'Pending Approval');
    if (q.includes('fail') || q.includes('outside') || q.includes('critical')) {
      if (criticalBatches.length === 0) {
        return 'Across the plant dataset, there are currently no CRITICAL failed batches.';
      }
      return `Overall Plant Summary: ${kpis.failed} of ${kpis.totalInspections} batches failed tolerance checks.\n\nCritical batches requiring attention:\n${criticalBatches
        .map((b) => {
          const fails = b.parameterResults
            .filter((p) => p.status === 'FAIL')
            .map((p) => `${p.label}: ${formatValue(p.actual, p.decimals, p.unit)} vs ${p.expectedDisplay}`)
            .join(', ');
          return `- ${b.batchNumber} (${b.productName}) — ${fails}`;
        })
        .join('\n')}`;
    }
    return `Overall Plant Summary (${kpis.totalInspections} inspections):\n- Passed: ${kpis.passed} (${kpis.complianceRate}% compliance rate)\n- Failed: ${kpis.failed}\n- Borderline Warning: ${kpis.warning}\n- Pending / Incomplete: ${kpis.pending}\n- Critical Deviations: ${kpis.criticalDeviations}\n- Awaiting Manager Approval: ${pendingList.length} (${pendingList.map((r) => r.batchNumber).join(', ') || 'None'})\n\nSelect a specific batch from the context dropdown to inspect exact parameter-level measurements and deviations.`;
  }

  const fails = selectedRecord.parameterResults.filter((p) => p.status === 'FAIL');
  const warnings = selectedRecord.parameterResults.filter((p) => p.status === 'WARNING');
  const missing = selectedRecord.parameterResults.filter((p) => p.status === 'MISSING');
  const header = `Batch ${selectedRecord.batchNumber} — ${selectedRecord.productName} (${selectedRecord.productId}) · Status: ${selectedRecord.overallStatus} · Max Severity: ${selectedRecord.maxSeverity}`;

  if (q.includes('outside') || q.includes('which parameter') || q.includes('why')) {
    if (fails.length === 0 && warnings.length === 0 && missing.length === 0) {
      return `${header}\n\nNo parameters are outside tolerance. All ${selectedRecord.parameterResults.length} verified readings pass within official specification limits.`;
    }
    const lines: string[] = [];
    if (fails.length > 0) {
      lines.push('Out-of-tolerance (FAIL):');
      fails.forEach((f) => lines.push(`- ${f.label}: ${formatValue(f.actual, f.decimals, f.unit)} vs ${f.expectedDisplay} (${f.differenceDisplay}, ${f.severity})`));
    }
    if (warnings.length > 0) {
      lines.push('Borderline (≤10% guardband WARNING):');
      warnings.forEach((w) => lines.push(`- ${w.label}: ${formatValue(w.actual, w.decimals, w.unit)} vs ${w.expectedDisplay} (${w.ruleExplanation})`));
    }
    if (missing.length > 0) {
      lines.push('Unavailable / Missing data:');
      missing.forEach((m) => lines.push(`- ${m.label}: Data missing (expected ${m.expectedDisplay}). Cannot validate until recorded.`));
    }
    return `${header}\n\n${lines.join('\n')}`;
  }

  if (q.includes('cause')) {
    const causes = selectedRecord.aiAdvisory?.probableRootCauses ?? buildSimulatedAdvisory(selectedRecord).probableRootCauses;
    return `${header}\n\nProbable root causes to investigate (advisory, not confirmed fact):\n${causes.map((c) => `- ${c}`).join('\n')}`;
  }

  if (q.includes('corrective') || q.includes('action')) {
    const actions = selectedRecord.aiAdvisory?.recommendedActions ?? buildSimulatedAdvisory(selectedRecord).recommendedActions;
    return `${header}\n\nRecommended corrective actions:\n${actions.map((a) => `- ${a}`).join('\n')}`;
  }

  if (q.includes('additional') || q.includes('follow-up') || q.includes('inspect')) {
    const followUps = selectedRecord.aiAdvisory?.followUpInspections ?? buildSimulatedAdvisory(selectedRecord).followUpInspections;
    return `${header}\n\nRecommended additional inspections:\n${followUps.map((f) => `- ${f}`).join('\n')}`;
  }

  return `${header}\n\nSimple summary:\n${selectedRecord.parameterResults
    .map((p) => `- ${p.label}: ${formatValue(p.actual, p.decimals, p.unit)} (spec ${p.expectedDisplay}) → ${p.status}`)
    .join('\n')}\n\nApproval state: ${selectedRecord.approvalStatus}${selectedRecord.missingCount > 0 ? '. Missing measurements must be supplied before final release.' : ''}`;
}

export async function askQualityAssistant(params: {
  question: string;
  selectedRecord: InspectionRecord | null;
  allRecords: InspectionRecord[];
  history: ChatMessage[];
}): Promise<{ answer: string; mode: AiMode; model: string; fallbackReason?: string }> {
  const contextLabel = params.selectedRecord
    ? `${params.selectedRecord.batchNumber} (${params.selectedRecord.productName})`
    : 'Overall Plant Summary';

  const contextData = params.selectedRecord
    ? {
        id: params.selectedRecord.id,
        productId: params.selectedRecord.productId,
        productName: params.selectedRecord.productName,
        batchNumber: params.selectedRecord.batchNumber,
        inspectionDate: params.selectedRecord.inspectionDate,
        overallStatus: params.selectedRecord.overallStatus,
        maxSeverity: params.selectedRecord.maxSeverity,
        approvalStatus: params.selectedRecord.approvalStatus,
        parameterResults: params.selectedRecord.parameterResults,
      }
    : {
        kpis: computeKpis(params.allRecords),
        batches: params.allRecords.map((r) => ({
          batchNumber: r.batchNumber,
          productId: r.productId,
          productName: r.productName,
          overallStatus: r.overallStatus,
          maxSeverity: r.maxSeverity,
          approvalStatus: r.approvalStatus,
          deviations: r.parameterResults
            .filter((p) => p.status !== 'PASS')
            .map((p) => ({
              label: p.label,
              actual: p.actual,
              unit: p.unit,
              expected: p.expectedDisplay,
              status: p.status,
              severity: p.severity,
            })),
        })),
      };

  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: params.question,
        contextLabel,
        contextData,
        history: params.history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      }),
    });

    if (res.ok) {
      const payload = (await res.json()) as {
        mode: AiMode;
        model: string;
        answer?: string;
        fallbackReason?: string;
      };
      if (payload.mode === 'live' && payload.answer) {
        return {
          mode: 'live',
          model: payload.model,
          answer: payload.answer,
        };
      }
      return {
        mode: 'demo',
        model: payload.model || 'simulated-deterministic-grounding',
        answer: buildGroundedDemoChatAnswer(params.question, params.selectedRecord, params.allRecords),
        fallbackReason: payload.fallbackReason,
      };
    }
  } catch {
    // Transparent fallback
  }

  return {
    mode: 'demo',
    model: 'simulated-deterministic-grounding',
    answer: buildGroundedDemoChatAnswer(params.question, params.selectedRecord, params.allRecords),
    fallbackReason: 'AI assistant endpoint unreachable; answering in DEMO MODE from verified records.',
  };
}
