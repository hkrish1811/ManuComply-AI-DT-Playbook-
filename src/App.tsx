import { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { AnalyticsView } from './components/AnalyticsView';
import { ApprovalCenterView } from './components/ApprovalCenterView';
import { AssistantView } from './components/AssistantView';
import { InspectionDetailDrawer } from './components/InspectionDetailDrawer';
import { InspectionsView } from './components/InspectionsView';
import { LoginView } from './components/LoginView';
import { OverviewView } from './components/OverviewView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { ToastContainer, type ToastItem } from './components/ToastContainer';
import { UploadView, type ValidatedSubmissionPayload } from './components/UploadView';
import {
  createSeedAuditLogs,
  createSeedInspections,
  DEMO_USERS,
  SEED_SPECS,
} from './data/seedData';
import { generateInspectionAdvisory } from './services/aiService';
import type {
  AppRoute,
  AuditLogEntry,
  ChatMessage,
  InspectionRecord,
  ProductSpec,
  UserAccount,
} from './types';
import {
  clearAllAppStorage,
  loadFromStorage,
  removeFromStorage,
  saveToStorage,
  STORAGE_KEYS,
} from './utils/storage';
import { validateBatch } from './utils/validationEngine';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    const saved = loadFromStorage<UserAccount | null>(STORAGE_KEYS.currentUser, null);
    if (saved) return saved;
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1') {
      return DEMO_USERS[1]; // Quality Manager for direct autostart
    }
    return null;
  });

  const [specs, setSpecs] = useState<ProductSpec[]>(() =>
    loadFromStorage(STORAGE_KEYS.specs, SEED_SPECS),
  );
  const [records, setRecords] = useState<InspectionRecord[]>(() =>
    loadFromStorage(STORAGE_KEYS.inspections, createSeedInspections()),
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    loadFromStorage(STORAGE_KEYS.auditLogs, createSeedAuditLogs()),
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    loadFromStorage(STORAGE_KEYS.chatHistory, []),
  );

  const [activeRoute, setActiveRoute] = useState<AppRoute>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [drawerRecordId, setDrawerRecordId] = useState<string | null>(null);
  const [reportRecordId, setReportRecordId] = useState<string>('');
  const [generatingAiId, setGeneratingAiId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => saveToStorage(STORAGE_KEYS.specs, specs), [specs]);
  useEffect(() => saveToStorage(STORAGE_KEYS.inspections, records), [records]);
  useEffect(() => saveToStorage(STORAGE_KEYS.auditLogs, auditLogs), [auditLogs]);
  useEffect(() => saveToStorage(STORAGE_KEYS.chatHistory, chatMessages), [chatMessages]);
  useEffect(() => {
    if (currentUser) saveToStorage(STORAGE_KEYS.currentUser, currentUser);
  }, [currentUser]);

  const notify = (
    title: string,
    message: string,
    variant: ToastItem['variant'] = 'info',
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const appendAudit = (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    const full: AuditLogEntry = {
      ...entry,
      id: `AUD-${Date.now().toString().slice(-5)}`,
      timestamp: new Date().toISOString(),
    };
    setAuditLogs((prev) => [full, ...prev]);
  };

  const handleSelectUser = (user: UserAccount) => {
    setCurrentUser(user);
    notify(`Signed in as ${user.title}`, `${user.name} (${user.email})`, 'success');
  };

  const handleSwitchUser = (user: UserAccount) => {
    setCurrentUser(user);
    appendAudit({
      actorName: user.name,
      actorRole: user.role,
      action: 'ROLE_SWITCHED',
      entityType: 'System',
      entityId: user.id,
      details: `Switched active workspace role to ${user.title}.`,
      severity: 'info',
    });
    notify(`Role switched`, `Now operating as ${user.title} (${user.name}).`, 'info');
  };

  const handleSignOut = () => {
    removeFromStorage(STORAGE_KEYS.currentUser);
    setCurrentUser(null);
    setDrawerRecordId(null);
    setActiveRoute('overview');
  };

  const handleValidateAndSave = (payload: ValidatedSubmissionPayload) => {
    if (!currentUser) return;
    const spec = specs.find((s) => s.id === payload.productId);
    if (!spec) return;

    const validation = validateBatch(spec, payload.measurements);
    const now = new Date().toISOString();
    const newId = `INS-${new Date().getFullYear()}-${Math.floor(500 + Math.random() * 499)}`;

    const newRecord: InspectionRecord = {
      id: newId,
      productId: spec.id,
      productName: spec.name,
      batchNumber: payload.batchNumber,
      inspectionDate: payload.inspectionDate,
      inspectorName: payload.inspectorName,
      inspectorEmail: currentUser.email,
      sourceFileName: payload.sourceFileName,
      sourceFileType: payload.sourceFileType,
      measurements: { ...payload.measurements },
      parameterResults: validation.parameterResults,
      overallStatus: validation.overallStatus,
      maxSeverity: validation.maxSeverity,
      passCount: validation.passCount,
      failCount: validation.failCount,
      warningCount: validation.warningCount,
      missingCount: validation.missingCount,
      approvalStatus: 'Draft',
      concessionOverride: false,
      aiAdvisory: null,
      reportsGeneratedCount: 0,
      timeline: [
        {
          id: `${newId}-t1`,
          action: 'Uploaded',
          actorName: currentUser.name,
          actorRole: currentUser.role,
          timestamp: now,
          comment: `Imported ${payload.sourceFileName} for batch ${payload.batchNumber}.`,
        },
        {
          id: `${newId}-t2`,
          action: 'Validated',
          actorName: currentUser.name,
          actorRole: currentUser.role,
          timestamp: now,
          comment: `Deterministic validation completed: ${validation.overallStatus} (Max severity: ${validation.maxSeverity}).`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    setRecords((prev) => [newRecord, ...prev]);
    appendAudit({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action:
        validation.overallStatus === 'FAIL'
          ? 'BATCH_VALIDATION_FAILED'
          : validation.overallStatus === 'PENDING'
            ? 'BATCH_INCOMPLETE_HOLD'
            : 'BATCH_VALIDATED',
      entityType: 'Inspection',
      entityId: newId,
      details: `Validated ${payload.batchNumber} (${spec.name}): ${validation.overallStatus} (${validation.failCount} fail, ${validation.warningCount} warning, ${validation.missingCount} missing).`,
      severity:
        validation.maxSeverity === 'CRITICAL'
          ? 'critical'
          : validation.overallStatus === 'PASS'
            ? 'info'
            : 'warning',
    });

    setDrawerRecordId(newId);
    notify(
      `Validated ${payload.batchNumber}`,
      `Deterministic verdict: ${validation.overallStatus} (${validation.maxSeverity}). Saved as Draft.`,
      validation.overallStatus === 'FAIL'
        ? 'error'
        : validation.overallStatus === 'PASS'
          ? 'success'
          : 'warning',
    );
  };

  const handleGenerateAi = async (record: InspectionRecord) => {
    if (!currentUser) return;
    setGeneratingAiId(record.id);
    const advisory = await generateInspectionAdvisory(record);
    const now = new Date().toISOString();

    setRecords((prev) =>
      prev.map((r) =>
        r.id !== record.id
          ? r
          : {
              ...r,
              aiAdvisory: advisory,
              updatedAt: now,
              timeline: [
                ...r.timeline,
                {
                  id: `${r.id}-ai-${Date.now()}`,
                  action: 'AI Summarized',
                  actorName: currentUser.name,
                  actorRole: currentUser.role,
                  timestamp: now,
                  comment:
                    advisory.mode === 'live'
                      ? `Live Gemini AI (${advisory.model}) advisory generated.`
                      : 'DEMO MODE (Simulated AI) advisory generated from verified measurements.',
                },
              ],
            },
      ),
    );
    setGeneratingAiId(null);

    notify(
      advisory.mode === 'live' ? 'Live Gemini AI updated' : 'DEMO MODE advisory generated',
      `Root-cause analysis saved for batch ${record.batchNumber}.`,
      advisory.mode === 'live' ? 'success' : 'info',
    );
  };

  const handleSubmitDraft = (recordId: string) => {
    if (!currentUser) return;
    const rec = records.find((r) => r.id === recordId);
    if (!rec) return;
    const now = new Date().toISOString();

    setRecords((prev) =>
      prev.map((r) =>
        r.id !== recordId
          ? r
          : {
              ...r,
              approvalStatus: 'Pending Approval',
              updatedAt: now,
              timeline: [
                ...r.timeline,
                {
                  id: `${r.id}-sub-${Date.now()}`,
                  action: 'Submitted',
                  actorName: currentUser.name,
                  actorRole: currentUser.role,
                  timestamp: now,
                  comment: `Submitted batch ${r.batchNumber} for Quality Manager review.`,
                },
              ],
            },
      ),
    );

    appendAudit({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'BATCH_SUBMITTED',
      entityType: 'Inspection',
      entityId: rec.id,
      details: `Submitted ${rec.batchNumber} (${rec.overallStatus}) to Pending Approval queue.`,
      severity: rec.maxSeverity === 'CRITICAL' ? 'critical' : 'info',
    });

    notify('Submitted for Review', `Batch ${rec.batchNumber} moved to Pending Approval.`, 'success');
  };

  const handleDecideBatch = ({
    recordId,
    decision,
    comment,
    concessionOverride,
  }: {
    recordId: string;
    decision: 'Approved' | 'Rejected';
    comment: string;
    concessionOverride: boolean;
  }) => {
    if (!currentUser) return;
    const rec = records.find((r) => r.id === recordId);
    if (!rec) return;
    const now = new Date().toISOString();

    setRecords((prev) =>
      prev.map((r) =>
        r.id !== recordId
          ? r
          : {
              ...r,
              approvalStatus: decision,
              concessionOverride,
              decisionComment: comment,
              decidedBy: currentUser.name,
              decidedAt: now,
              updatedAt: now,
              timeline: [
                ...r.timeline,
                {
                  id: `${r.id}-dec-${Date.now()}`,
                  action: concessionOverride ? 'Concession Approved' : decision,
                  actorName: currentUser.name,
                  actorRole: currentUser.role,
                  timestamp: now,
                  comment,
                  concessionOverride,
                },
              ],
            },
      ),
    );

    appendAudit({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: concessionOverride
        ? 'CONCESSION_OVERRIDE_APPROVED'
        : decision === 'Approved'
          ? 'BATCH_APPROVED'
          : 'BATCH_REJECTED',
      entityType: 'Inspection',
      entityId: rec.id,
      details: `${decision} batch ${rec.batchNumber}${concessionOverride ? ' WITH CONCESSION OVERRIDE' : ''}. Comment: "${comment}"`,
      severity: concessionOverride || decision === 'Rejected' ? 'critical' : 'info',
    });

    notify(
      concessionOverride ? `Concession Approved: ${rec.batchNumber}` : `${decision}: ${rec.batchNumber}`,
      comment,
      decision === 'Rejected' ? 'warning' : 'success',
    );
  };

  const handleRecordExported = (recordId: string, format: 'PDF' | 'CSV' | 'JSON') => {
    if (!currentUser) return;
    const rec = records.find((r) => r.id === recordId);
    if (!rec) return;
    const now = new Date().toISOString();

    setRecords((prev) =>
      prev.map((r) =>
        r.id !== recordId
          ? r
          : {
              ...r,
              reportsGeneratedCount: r.reportsGeneratedCount + 1,
              timeline: [
                ...r.timeline,
                {
                  id: `${r.id}-rpt-${Date.now()}`,
                  action: 'Report Generated',
                  actorName: currentUser.name,
                  actorRole: currentUser.role,
                  timestamp: now,
                  comment: `Exported ${format} compliance report for batch ${r.batchNumber}.`,
                },
              ],
            },
      ),
    );

    appendAudit({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: `REPORT_EXPORTED_${format}`,
      entityType: 'Report',
      entityId: recordId,
      details: `Exported ${format} compliance bundle for batch ${rec.batchNumber}.`,
      severity: 'info',
    });

    notify(`${format} Report Ready`, `Audit trail recorded for ${rec.batchNumber}.`, 'success');
  };

  const handleAddSpec = (newSpec: ProductSpec) => {
    if (!currentUser) return;
    setSpecs((prev) => [newSpec, ...prev]);
    appendAudit({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'SPEC_PUBLISHED',
      entityType: 'ProductSpec',
      entityId: newSpec.id,
      details: `Published new official specification "${newSpec.name}" (${newSpec.parameters.length} parameters).`,
      severity: 'info',
    });
    notify('Specification Published', `${newSpec.id} — ${newSpec.name} added to catalog.`, 'success');
  };

  const handleResetDemoData = () => {
    clearAllAppStorage();
    setSpecs(SEED_SPECS);
    setRecords(createSeedInspections());
    setAuditLogs(createSeedAuditLogs());
    setChatMessages([]);
    if (currentUser) saveToStorage(STORAGE_KEYS.currentUser, currentUser);
    setDrawerRecordId(null);
    notify('Demo Data Restored', 'All 5 product specs and 9 inspection batches have been reset.', 'info');
  };

  if (!currentUser) {
    return (
      <>
        <LoginView onSelectUser={handleSelectUser} />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  const drawerRecord = drawerRecordId
    ? records.find((r) => r.id === drawerRecordId) ?? null
    : null;

  return (
    <>
      <AppShell
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        currentUser={currentUser}
        onSwitchUser={handleSwitchUser}
        onSignOut={handleSignOut}
        records={records}
        onOpenInspection={(id) => setDrawerRecordId(id)}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
      >
        {activeRoute === 'overview' && (
          <OverviewView
            records={records}
            onOpenInspection={(id) => setDrawerRecordId(id)}
            onNavigate={setActiveRoute}
          />
        )}

        {activeRoute === 'inspections' && (
          <InspectionsView
            records={records}
            globalSearch={globalSearch}
            onOpenInspection={(id) => setDrawerRecordId(id)}
            onOpenReport={(id) => {
              setReportRecordId(id);
              setActiveRoute('reports');
            }}
          />
        )}

        {activeRoute === 'upload' && (
          <UploadView
            specs={specs}
            currentUser={currentUser}
            onValidateAndSave={handleValidateAndSave}
            onNotify={notify}
          />
        )}

        {activeRoute === 'assistant' && (
          <AssistantView
            records={records}
            messages={chatMessages}
            onMessagesChange={setChatMessages}
            initialContextId={drawerRecordId ?? undefined}
          />
        )}

        {activeRoute === 'reports' && (
          <ReportsView
            records={records}
            specs={specs}
            selectedId={
              reportRecordId ||
              records.find((r) => r.batchNumber === 'B-2026-041')?.id ||
              records[0]?.id ||
              ''
            }
            onSelectId={setReportRecordId}
            generatingAi={Boolean(generatingAiId)}
            onRefreshAi={(rec) => void handleGenerateAi(rec)}
            onRecordExported={handleRecordExported}
          />
        )}

        {activeRoute === 'approvals' && (
          <ApprovalCenterView
            records={records}
            currentUser={currentUser}
            onSubmitDraft={handleSubmitDraft}
            onDecideBatch={handleDecideBatch}
            onOpenInspection={(id) => setDrawerRecordId(id)}
          />
        )}

        {activeRoute === 'analytics' && (
          <AnalyticsView
            records={records}
            specs={specs}
            onOpenInspection={(id) => setDrawerRecordId(id)}
          />
        )}

        {activeRoute === 'settings' && (
          <SettingsView
            specs={specs}
            auditLogs={auditLogs}
            currentUser={currentUser}
            onAddSpec={handleAddSpec}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </AppShell>

      <InspectionDetailDrawer
        record={drawerRecord}
        currentUser={currentUser}
        generatingAi={Boolean(drawerRecord && generatingAiId === drawerRecord.id)}
        onClose={() => setDrawerRecordId(null)}
        onGenerateAi={(rec) => void handleGenerateAi(rec)}
        onOpenReport={(id) => {
          setReportRecordId(id);
          setDrawerRecordId(null);
          setActiveRoute('reports');
        }}
        onSubmitDraft={handleSubmitDraft}
        onGoToApprovals={() => setActiveRoute('approvals')}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
