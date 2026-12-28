export type UserRole = 'Inspector' | 'Manager' | 'Admin';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  initials: string;
}

export type RuleType = 'range' | 'min' | 'max';

export interface SpecParameter {
  key: string;
  label: string;
  unit: string;
  ruleType: RuleType;
  nominal?: number;
  min?: number;
  max?: number;
  toleranceDisplay: string;
  decimals: number;
}

export interface ProductSpec {
  id: string;
  name: string;
  category: string;
  revision: string;
  referenceStandardNote: string;
  parameters: SpecParameter[];
  createdAt: string;
}

export type ParameterStatus = 'PASS' | 'FAIL' | 'WARNING' | 'MISSING';
export type OverallStatus = 'PASS' | 'FAIL' | 'WARNING' | 'PENDING';
export type SeverityLevel = 'NONE' | 'MINOR' | 'MAJOR' | 'CRITICAL';
export type ApprovalStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected';
export type AiMode = 'live' | 'demo';

export interface ParameterValidationResult {
  key: string;
  label: string;
  unit: string;
  ruleType: RuleType;
  expectedDisplay: string;
  nominal?: number;
  min?: number;
  max?: number;
  actual: number | null;
  diffFromNominal: number | null;
  limitBreach: number | null;
  differenceDisplay: string;
  status: ParameterStatus;
  severity: SeverityLevel;
  ruleExplanation: string;
  decimals: number;
}

export interface AiAdvisory {
  mode: AiMode;
  model: string;
  generatedAt: string;
  executiveSummary: string;
  deviationAnalysis: string;
  probableRootCauses: string[];
  recommendedActions: string[];
  followUpInspections: string[];
  disclaimer: string;
  fallbackReason?: string;
}

export interface ApprovalRecord {
  id: string;
  action: 'Uploaded' | 'Validated' | 'AI Summarized' | 'Submitted' | 'Approved' | 'Rejected' | 'Concession Approved' | 'Report Generated';
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
  comment: string;
  concessionOverride?: boolean;
}

export interface InspectionRecord {
  id: string;
  productId: string;
  productName: string;
  batchNumber: string;
  inspectionDate: string;
  inspectorName: string;
  inspectorEmail: string;
  sourceFileName: string;
  sourceFileType: string;
  measurements: Record<string, number | null>;
  parameterResults: ParameterValidationResult[];
  overallStatus: OverallStatus;
  maxSeverity: SeverityLevel;
  passCount: number;
  failCount: number;
  warningCount: number;
  missingCount: number;
  approvalStatus: ApprovalStatus;
  concessionOverride: boolean;
  decisionComment?: string;
  decidedBy?: string;
  decidedAt?: string;
  aiAdvisory: AiAdvisory | null;
  reportsGeneratedCount: number;
  timeline: ApprovalRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'Inspection' | 'ProductSpec' | 'System' | 'Report';
  entityId: string;
  details: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  contextId: string;
  mode?: AiMode;
  model?: string;
  fallbackReason?: string;
}

export type AppRoute =
  | 'overview'
  | 'inspections'
  | 'upload'
  | 'assistant'
  | 'reports'
  | 'approvals'
  | 'analytics'
  | 'settings';
