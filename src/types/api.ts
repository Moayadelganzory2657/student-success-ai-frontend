export type HorizonType = "early" | "late";
export type RiskLevel = "Low" | "Medium" | "High";
export type AudienceType = "management" | "specialist" | "student_plan";
export type LanguageType = "ar" | "bilingual";
export type AIProviderType =
  | "local_fallback"
  | "openai"
  | "gemini"
  | "anthropic"
  | "openai_compatible";

export interface APIErrorPayload {
  detail: string;
  error_code: string;
  message_ar: string;
}

export interface HealthResponse {
  status: "ok";
  models_loaded: boolean;
  early_model: string;
  late_model: string;
  sources_count: number;
  version: string;
}

export interface ModelMetricEntry {
  cv_accuracy_mean: number;
  cv_precision_mean: number;
  cv_recall_mean: number;
  cv_f1_mean: number;
  cv_roc_auc_mean: number;
  cv_selection_score: number;
  test_accuracy: number;
  test_precision: number;
  test_recall: number;
  test_f1: number;
  test_roc_auc: number;
  confusion_matrix: number[][];
}

export interface GlobalTopFeature {
  feature: string;
  importance_mean: number;
  importance_std: number;
  direction_note: string;
}

export interface ScenarioMetricsBlock {
  scenario: string;
  selection_criterion: string;
  features_used: string[];
  numeric_cols: string[];
  categorical_cols: string[];
  train_size: number;
  test_size: number;
  best_model: string;
  metrics: Record<string, ModelMetricEntry>;
  explainability: {
    method: string;
    scoring_metric: string;
    n_repeats: number;
    global_top_features: GlobalTopFeature[];
    local_attribution_supported: boolean;
  };
}

export interface MetricsSummaryResponse {
  data_summary: {
    source: string;
    doi: string;
    math_rows: number;
    portuguese_rows: number;
    total_rows: number;
    total_columns: number;
    missing_values: number;
    cross_course_matched_pairs: number;
    unique_demographic_groups: number;
    at_risk_count: number;
    passing_count: number;
    at_risk_rate: number;
    pass_threshold: string;
  };
  early_prediction: ScenarioMetricsBlock;
  late_prediction: ScenarioMetricsBlock;
  student_overlap_sensitivity: {
    note: string;
    early_prediction: {
      model_evaluated: string;
      unique_groups: number;
      group_kfold_5: {
        accuracy_mean: number;
        precision_mean: number;
        recall_mean: number;
        f1_mean: number;
        roc_auc_mean: number;
      };
    };
    late_prediction: {
      model_evaluated: string;
      unique_groups: number;
      group_kfold_5: {
        accuracy_mean: number;
        precision_mean: number;
        recall_mean: number;
        f1_mean: number;
        roc_auc_mean: number;
      };
    };
  };
  risk_thresholds: {
    Low: string;
    Medium: string;
    High: string;
    rationale: string;
  };
  poc_disclaimer: string;
  poc_disclaimer_ar: string;
}

export interface FeatureMeta {
  feature: string;
  label_en: string;
  label_ar: string;
  kind: "numeric" | "categorical";
  category: string;
  min?: number;
  max?: number;
  allowed_values?: string[];
  default: string | number;
  essential: boolean;
  help_ar?: string;
}

export interface StudentPreset {
  preset_id: string;
  label_ar: string;
  label_en: string;
  description_ar: string;
  description_en: string;
  payload: Record<string, string | number>;
}

export interface PresetsResponse {
  presets: Record<string, StudentPreset>;
  feature_defaults: Record<string, string | number>;
  feature_metadata: Record<string, FeatureMeta>;
}

/* ---- Result-sheet extraction (POST /api/v1/entry/extract-result) ----
   Normalized client-side in api/client.ts: whatever shape the backend
   returns, the page only ever sees this. Confidence is 0–100 (null when
   the backend did not report one). Name-like fields are dropped during
   normalization — extraction is anonymized, the file is not stored. */
export interface ExtractedField {
  value: string | number;
  confidence: number | null;
}

export interface ExtractedSubjectGrade {
  subject: string;
  grade: string | number;
  confidence: number | null;
}

export interface ExtractResultResponse {
  fields: Record<string, ExtractedField>;
  missing: string[];
  warnings: string[];
  subjectGrades: ExtractedSubjectGrade[];
}

export interface DriverAttribution {
  feature: string;
  label_ar: string;
  label_en: string;
  raw_value: unknown;
  contribution: number;
  direction: "increases_risk" | "protective";
  attribution_unit: string;
  attribution_method: string;
}

export interface CitationItem {
  source_id: string;
  domain: string;
  title: string;
  title_ar: string;
  authors: string[];
  year: number | null;
  citation_apa: string;
  source_url: string;
  local_file: string;
}

export interface GroundedRecommendation {
  id: string;
  domain: "social_work" | "behavioral_psychology" | "academic";
  category: string;
  category_ar: string;
  category_en: string;
  detail: string;
  detail_ar: string;
  detail_en: string;
  framework_name_ar: string;
  framework_name_en: string;
  source_ids: string[];
  citations: CitationItem[];
}

export interface AgenticStage {
  stage_id: string;
  stage_key: "perception" | "planning" | "execution" | "learning_feedback";
  title_ar: string;
  title_en: string;
  course_reference: string;
  summary_ar: string;
  summary_en: string;
}

export interface ImmediateAction {
  role_ar: string;
  role_en: string;
  action_ar: string;
  action_en: string;
  source_ids: string[];
}

export interface WeeklyMilestone {
  week_number: number;
  focus_ar: string;
  focus_en: string;
  student_task_ar: string;
  educator_task_ar: string;
  family_task_ar: string;
  target_kpi_ar: string;
  grounded_source_ids: string[];
}

export interface MeasurableKPI {
  metric_ar: string;
  metric_en: string;
  baseline: string;
  target: string;
  timeline: string;
}

export interface StudentImprovementPlan {
  student_id: string;
  horizon: HorizonType;
  risk_probability: number;
  risk_percent: number;
  risk_level: RiskLevel;
  priority_tier_ar: string;
  priority_tier_en: string;
  executive_summary_ar: string;
  executive_summary_en: string;
  agentic_ai_workflow: AgenticStage[];
  immediate_actions_48h: ImmediateAction[];
  weekly_milestones: WeeklyMilestone[];
  measurable_kpis: MeasurableKPI[];
  social_work_interventions: GroundedRecommendation[];
  behavioral_psychology_interventions: GroundedRecommendation[];
  grounded_citations: CitationItem[];
  human_in_the_loop_notice_ar: string;
  human_in_the_loop_notice_en: string;
}

export interface SinglePredictionResponse {
  student_id: string;
  horizon: HorizonType;
  model_used: string;
  risk_probability: number;
  risk_percent: number;
  risk_level: RiskLevel;
  top_drivers: DriverAttribution[];
  improvement_plan: StudentImprovementPlan;
  recommendations: GroundedRecommendation[];
}

export interface ScoredStudentResult {
  student_id: string;
  subject: string;
  G1: number | null;
  G2: number | null;
  absences: number | null;
  failures: number | null;
  studytime: number | null;
  risk_probability: number;
  risk_percent: number;
  risk_level: RiskLevel;
  top_risk_drivers: string;
  top_drivers: DriverAttribution[];
  suggested_next_step: string;
  features?: Record<string, unknown>;
}

export interface CohortStudentItem extends ScoredStudentResult {
  source_origin: "sample" | "manual" | "batch_upload" | "google_sheets";
  raw_payload?: Record<string, unknown>;
}

export interface SummaryKPIs {
  total_students: number;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
  high_risk_pct: number;
  medium_risk_pct: number;
  low_risk_pct: number;
  avg_risk_percent: number;
  avg_absences?: number | null;
}

export interface BatchPredictionResponse {
  horizon: HorizonType;
  model_used: string;
  summary_kpis: SummaryKPIs;
  validation: Record<string, unknown>;
  results: ScoredStudentResult[];
  priority_plans: StudentImprovementPlan[];
}

export interface SampleStudentsResponse {
  horizon: HorizonType;
  model_used: string;
  total: number;
  limit: number;
  offset: number;
  summary_kpis: SummaryKPIs;
  students: ScoredStudentResult[];
}

export interface AIConfigInput {
  provider: AIProviderType;
  api_key: string;
  model: string;
  base_url: string;
  allow_fallback: boolean;
}

export interface ReportRequest {
  audience: AudienceType;
  language: LanguageType;
  horizon: HorizonType;
  student_ids?: string[];
  student_payload?: Record<string, unknown>;
  students?: Record<string, unknown>[];
  cohort_summary?: Record<string, unknown>;
  ai_config?: AIConfigInput;
}

export interface ReportGenerationResponse {
  generation_mode: "ai_api" | "local_fallback";
  provider_used: string;
  model_used: string;
  fallback_reason: string | null;
  pdpl_sanitized: boolean;
  report_markdown: string;
  sections: Record<string, string>;
  student_plans: StudentImprovementPlan[];
}

export interface SheetsStatusResponse {
  gspread_installed: boolean;
  credentials_configured: boolean;
  mode: "credentialed" | "local_fallback" | "apps_script";
  message_ar: string;
  message_en: string;
}

export interface SheetsImportRequest {
  sheet_id?: string | null;
  worksheet_name?: string;
  credentials_json?: Record<string, unknown> | string | null;
  horizon?: HorizonType;
  allow_fallback?: boolean;
}

export interface SheetsImportResponse {
  mode: "credentialed" | "local_fallback" | "apps_script";
  source_format: string;
  rows_imported: number;
  validation: Record<string, unknown>;
  records: Record<string, unknown>[];
}

export interface SheetsExportRequest {
  horizon: HorizonType;
  students?: Record<string, unknown>[];
  student_ids?: string[];
  sheet_id?: string | null;
  worksheet_name?: string;
  credentials_json?: Record<string, unknown> | string | null;
  format?: "both" | "csv" | "xlsx";
  allow_fallback?: boolean;
}

export interface SheetsExportResponse {
  mode: "credentialed" | "local_fallback" | "apps_script";
  rows_synced: number;
  worksheet_name: string;
  csv_fallback_base64: string | null;
  xlsx_fallback_base64: string | null;
  synced_at: string;
  message_ar: string;
}

export interface StudentPdfReport {
  report_number?: string;
  student_id: string;
  month: string;
  pdf_url: string;
  months_included: string[];
  ai_used: boolean;
  risk_level: string;
  risk_percent: number;
}

export interface StudentPdfBatchResponse {
  month: string;
  generated: number;
  reports: StudentPdfReport[];
  errors: { student_id: string; error: string }[];
}

export interface SyncAccessResponse {
  granted: number;
  skipped: string[];
}

export interface SendMonthlyEmailsResponse {
  month: string;
  test_mode: boolean;
  sent: number;
  skipped: string[];
  remaining_quota?: number;
}

export interface ClassSummaryResponse {
  month: string;
  stats: Record<string, number | string>;
  summary_ar: string;
  ai_used: boolean;
}

export interface FollowupEventsResponse {
  created: number;
  skipped: number;
  message_ar?: string;
}

export interface AiStatusResponse {
  gemini_key_configured: boolean;
  configured_model: string;
  fallback_models: string[];
  last_success_at: string | null;
  last_success_model?: string | null;
  last_error_category: string | null;
  last_error_model: string | null;
  last_error_at: string | null;
}

export interface StructuredClassSummary {
  risk_summary: string;
  evidence: string[];
  areas_of_concern: string[];
  improvement_goals: string[];
  recommended_actions: string[];
  success_metrics: string[];
  missing_data: string[];
  confidence: string;
}

export interface EarlyDeclineItem {
  student_id: string;
  G1: number | null;
  G2: number | null;
  drop_points: number;
  risk_percent: number;
  risk_level: string;
}

export interface ClassSummaryStructuredResponse extends ClassSummaryResponse {
  structured: StructuredClassSummary;
  early_decline: EarlyDeclineItem[];
}

export interface DataQualityIssue {
  student_id: string;
  issue: string;
  detail_ar: string;
}

export interface DataQualityResponse {
  total_records: number;
  checked_at: string;
  counts: {
    missing_fields: number;
    duplicates: number;
    conflicts: number;
    invalid_values: number;
  };
  issues: DataQualityIssue[];
  summary_ar: string;
}

/* ---- Auth / roles (backend contract, implemented in parallel) ---- */
export type UserRole = "admin" | "teacher" | "counselor" | "parent";

export interface AuthUser {
  email: string;
  role: UserRole;
  name?: string | null;
  student_id?: string | null;
  class_name?: string | null;
  /** Frontend-only demo session (auth backend not configured yet). */
  demo?: boolean;
}

export interface RequestCodeResponse {
  sent: boolean;
}

export interface VerifyCodeResponse extends AuthUser {
  token: string;
}

/* ---- Public report verification ---- */
export interface ReportVerifyResponse {
  valid: boolean;
  month?: string | null;
  issued_at?: string | null;
  status?: string | null;
}

/* ---- Monthly run / management Q&A ---- */
export type MonthlyRunSummary = Record<string, unknown>;

export interface AskResponse {
  answer: string;
  ai_used: boolean;
  data?: unknown;
}

/* ---- Interventions & subject grades ---- */
export interface InterventionRow {
  id?: string | number;
  student_id: string;
  action: string;
  result?: string | null;
  created_at?: string | null;
  created_by?: string | null;
}

export interface SubjectGradeRow {
  id?: string | number;
  student_id: string;
  month: string;
  subject: string;
  grade_percent: number;
  teacher_notes?: string | null;
  created_at?: string | null;
}

/* ---- Academic quality upgrades: evaluation / explain / fairness /
   intervention impact / research export / audit (backend contract) ---- */

export interface CalibrationBin {
  bin_low?: number | null;
  bin_high?: number | null;
  mean_predicted?: number | null;
  observed_rate?: number | null;
  count?: number | null;
}

export interface ConfusionMatrix {
  tp?: number | null;
  fp?: number | null;
  tn?: number | null;
  fn?: number | null;
}

export interface EvaluatedModel {
  label_ar?: string | null;
  accuracy?: number | null;
  precision?: number | null;
  recall?: number | null;
  f1?: number | null;
  roc_auc?: number | null;
  confusion_matrix?: ConfusionMatrix | null;
  calibration?: CalibrationBin[] | null;
}

export interface ModelEvaluationResponse {
  generated_at?: string | null;
  dataset?: { name_ar?: string | null; n?: number | null; note_ar?: string | null } | null;
  seed?: number | null;
  test_size?: number | null;
  horizons?: {
    early?: HorizonEvaluation | null;
    late?: HorizonEvaluation | null;
  } | null;
  /* Optional quality upgrades (backend may omit any of these). Shapes are
     deliberately permissive: the UI normalizes defensively and shows an
     honest empty state when a block is absent. */
  cross_validation?: CrossValidationBlock | null;
  baselines?: BaselineResult[] | Record<string, unknown> | null;
  threshold_sweep?: ThresholdSweepBlock | ThresholdSweepPoint[] | null;
}

export interface HorizonEvaluation {
  models?: Record<string, EvaluatedModel> | null;
  cross_validation?: CrossValidationBlock | null;
  baselines?: BaselineResult[] | Record<string, unknown> | null;
  threshold_sweep?: ThresholdSweepBlock | ThresholdSweepPoint[] | null;
}

/** One metric's cross-validation summary: mean ± std + bootstrap CI.
 *  CI may arrive as ci_low/ci_high, ci95_*, lower/upper, or a pair. */
export interface MetricStat {
  mean?: number | null;
  std?: number | null;
  ci_low?: number | null;
  ci_high?: number | null;
  ci95_low?: number | null;
  ci95_high?: number | null;
  lower?: number | null;
  upper?: number | null;
  bootstrap_ci?: [number, number] | { low?: number | null; high?: number | null } | null;
}

export interface CrossValidatedModel {
  label_ar?: string | null;
  metrics?: Record<string, MetricStat | number | null> | null;
  /* Flat alternatives: accuracy: {mean,std,...} or accuracy_mean/accuracy_std. */
  [key: string]: unknown;
}

export interface CrossValidationBlock {
  n_splits?: number | null;
  folds?: number | null;
  n_bootstrap?: number | null;
  note_ar?: string | null;
  interpretation_ar?: string | null;
  models?: Record<string, CrossValidatedModel> | CrossValidatedModel[] | null;
  horizons?: {
    early?: { models?: Record<string, CrossValidatedModel> | CrossValidatedModel[] | null } | CrossValidatedModel | null;
    late?: { models?: Record<string, CrossValidatedModel> | CrossValidatedModel[] | null } | CrossValidatedModel | null;
  } | null;
  early?: { models?: Record<string, CrossValidatedModel> | CrossValidatedModel[] | null } | null;
  late?: { models?: Record<string, CrossValidatedModel> | CrossValidatedModel[] | null } | null;
  [key: string]: unknown;
}

export interface BaselineResult {
  key?: string | null;
  name?: string | null;
  label_ar?: string | null;
  horizon?: string | null;
  is_model?: boolean | null;
  accuracy?: number | null;
  precision?: number | null;
  recall?: number | null;
  f1?: number | null;
  roc_auc?: number | null;
  metrics?: Record<string, number | MetricStat | null> | null;
  lift?: number | null;
  lift_ar?: string | null;
  note_ar?: string | null;
  [key: string]: unknown;
}

export interface ThresholdSweepPoint {
  threshold?: number | null;
  precision?: number | null;
  recall?: number | null;
  f1?: number | null;
  accuracy?: number | null;
  tp?: number | null;
  fp?: number | null;
  tn?: number | null;
  fn?: number | null;
  false_alarms?: number | null;
  missed?: number | null;
  missed_at_risk?: number | null;
  flagged?: number | null;
  flagged_count?: number | null;
  explanation_ar?: string | null;
  [key: string]: unknown;
}

export interface ThresholdSweepBlock {
  points?: ThresholdSweepPoint[] | null;
  sweep?: ThresholdSweepPoint[] | null;
  rows?: ThresholdSweepPoint[] | null;
  horizons?: Record<string, ThresholdSweepBlock> | null;
  horizon?: string | null;
  production_threshold?: number | null;
  recommended_min?: number | null;
  recommended_max?: number | null;
  recommended_range?: [number, number] | { min?: number | null; max?: number | null } | null;
  explanation_ar?: string | null;
  note_ar?: string | null;
  [key: string]: unknown;
}

/* ---- Data drift (GET /api/v1/model/drift) ---- */
export interface DriftFeature {
  feature?: string | null;
  label_ar?: string | null;
  psi?: number | null;
  status_ar?: string | null;
  status?: string | null;
  [key: string]: unknown;
}

export interface ModelDriftResponse {
  available?: boolean | null;
  cohort_n?: number | null;
  reference_n?: number | null;
  features?: DriftFeature[] | null;
  verdict_ar?: string | null;
  caveat_ar?: string | null;
  message_ar?: string | null;
  [key: string]: unknown;
}

/* ---- Publication abstract (POST /api/v1/export/abstract) ---- */
export interface AbstractResponse {
  abstract_ar?: string | null;
  abstract_en?: string | null;
  keywords_ar?: string[] | string | null;
  keywords_en?: string[] | string | null;
  numbers?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface ExplainDriver {
  feature: string;
  label_ar?: string | null;
  value?: unknown;
  direction?: string | null;
  magnitude?: number | null;
  contribution?: number | null;
}

export interface ExplainResponse {
  student_id?: string | null;
  risk_probability?: number | null;
  risk_level_ar?: string | null;
  method_ar?: string | null;
  drivers?: ExplainDriver[] | null;
}

export interface FairnessCategory {
  value?: unknown;
  label_ar?: string | null;
  n?: number | null;
  high_risk_count?: number | null;
  high_risk_rate?: number | null;
}

export interface FairnessGroup {
  attribute: string;
  label_ar?: string | null;
  categories?: FairnessCategory[] | null;
  disparity_ratio?: number | null;
  flag_ar?: string | null;
  small_n?: boolean | null;
}

export interface FairnessResponse {
  source_ar?: string | null;
  n?: number | null;
  groups?: FairnessGroup[] | null;
}

export interface InterventionImpactResponse {
  available_months?: string[] | null;
  summary?: {
    improved?: number | null;
    stable?: number | null;
    worsened?: number | null;
    total?: number | null;
    avg_risk_delta?: number | null;
  } | null;
  by_plan_status?: { status_ar?: string | null; count?: number | null; avg_risk_delta?: number | null }[] | null;
  top_improvers?: { student_id: string; risk_a?: number | null; risk_b?: number | null; delta?: number | null }[] | null;
  note_ar?: string | null;
}

export interface ResearchExportResponse {
  filename?: string | null;
  csv?: string | null;
  dictionary_filename?: string | null;
  dictionary_csv?: string | null;
  rows?: number | null;
  columns?: string[] | null;
  column_count?: number | null;
}

export interface AuditEntry {
  time?: string | null;
  actor?: string | null;
  role?: string | null;
  action?: string | null;
  target?: string | null;
  details?: unknown;
}

export interface AuditLogResponse {
  entries?: AuditEntry[] | null;
}

/* ---- Admin user management (/api/v1/admin/users, admin only) ---- */

/** Access scope, derived from the role: admin/counselor see everyone,
 *  a teacher sees one class, a parent sees one student. */
export type AdminUserScope = "all" | "class" | "student";

export interface AdminUser {
  id?: string | number | null;
  name: string;
  email: string;
  role: UserRole;
  scope: AdminUserScope;
  class_name?: string | null;
  student_id?: string | null;
  active: boolean;
}

export interface AdminUserCreate {
  name: string;
  email: string;
  role: UserRole;
  scope: AdminUserScope;
  class_name: string | null;
  student_id: string | null;
  active: boolean;
}

export type AdminUserUpdate = Partial<
  Pick<AdminUser, "name" | "role" | "scope" | "class_name" | "student_id" | "active">
>;

/* ---- Student archive (GET /api/v1/students/{id}/archive,
   POST /api/v1/students/{id}/notes). Normalized tolerantly in
   api/client.ts — aliases/percent-vs-probability never reach the UI. ---- */
export interface ArchiveReportSection {
  month: string;
  generated_at: string | null;
  risk_level: RiskLevel | string | null;
  risk_percent: number | null;
  report_text: string;
  meta: Record<string, unknown>;
  pdf_url: string | null;
  report_number: string | null;
}

export interface ArchiveIntervention {
  id?: string | number;
  action: string;
  result: string | null;
  status: string | null;
  due_date: string | null;
  created_at: string | null;
  created_by: string | null;
}

export interface ArchiveAuditEntry {
  time: string | null;
  actor: string | null;
  role: string | null;
  action: string;
  target: string | null;
  details: string | null;
}

export interface StudentNote {
  id?: string | number;
  text: string;
  created_at: string | null;
  created_by: string | null;
}

export interface RiskHistoryPoint {
  month: string;
  risk_percent: number;
  risk_level: RiskLevel | string | null;
}

export interface StudentArchive {
  student_id: string;
  report_sections: ArchiveReportSection[];
  interventions: ArchiveIntervention[];
  subject_grades: SubjectGradeRow[];
  audit: ArchiveAuditEntry[];
  notes: StudentNote[];
  risk_history: RiskHistoryPoint[];
  counts: Record<string, number>;
  errors: Record<string, string>;
}

/* ---- Automation center (GET /api/v1/automation/status,
   POST /api/v1/automation/run, GET /api/v1/automation/approvals,
   POST /api/v1/automation/approvals/{id}/decide). Normalized tolerantly
   in api/client.ts — alias ids/statuses never reach the UI. ---- */
export type AutomationPipelineId =
  | "extract_results"
  | "risk_scan"
  | "intervention_suggestions"
  | "monthly_reports"
  | "access_sync"
  | "data_quality";

export type AutomationRunStatus =
  | "idle"
  | "queued"
  | "running"
  | "success"
  | "failed"
  | "disabled"
  | "unknown";

export interface AutomationPipeline {
  /** Canonical id when recognized, otherwise the server's own id. */
  id: string;
  label_ar: string | null;
  status: AutomationRunStatus;
  last_run_at: string | null;
  next_run_at: string | null;
  schedule_ar: string | null;
  detail_ar: string | null;
  pending_count: number | null;
}

export interface AutomationRun {
  id?: string | number;
  pipeline: string;
  status: AutomationRunStatus;
  started_at: string | null;
  finished_at: string | null;
  triggered_by: string | null;
  summary_ar: string | null;
}

export interface AutomationScheduleEntry {
  pipeline: string;
  label_ar: string | null;
  schedule_ar: string | null;
  next_run_at: string | null;
  enabled: boolean | null;
}

export interface AutomationStatusResponse {
  pipelines: AutomationPipeline[];
  schedule: AutomationScheduleEntry[];
  recent_runs: AutomationRun[];
  pending_approvals: number | null;
  updated_at: string | null;
}

export interface AutomationApproval {
  id: string | number;
  kind: string | null;
  title_ar: string;
  detail_ar: string | null;
  student_id: string | null;
  pipeline: string | null;
  created_at: string | null;
  requested_by: string | null;
  status: string | null;
}

export interface AutomationRunResponse {
  pipeline: string;
  status: AutomationRunStatus;
  message_ar: string | null;
  run_id: string | number | null;
}

export interface AutomationDecideResponse {
  id: string | number;
  approve: boolean;
  status: string | null;
  message_ar: string | null;
}

/* ---- Dashboard summary (GET /api/v1/dashboard/summary) + tasks CRUD
   (/api/v1/tasks). Normalized tolerantly in api/client.ts: alias keys and
   nested wrappers never reach the UI, and every count may be null when
   the backend build does not report it yet. ---- */
export interface DashboardClassSlice {
  class_name: string;
  total: number | null;
  high_risk: number | null;
  avg_risk_percent: number | null;
}

export interface DashboardInsight {
  title_ar: string;
  detail_ar: string | null;
  severity: "high" | "medium" | "low" | "info";
  tab: string | null;
  student_id: string | null;
}

export interface DashboardSummary {
  generated_at: string | null;
  total_students: number | null;
  high_risk_count: number | null;
  medium_risk_count: number | null;
  low_risk_count: number | null;
  high_risk_pct: number | null;
  medium_risk_pct: number | null;
  low_risk_pct: number | null;
  avg_risk_percent: number | null;
  avg_absences: number | null;
  tasks_total: number | null;
  tasks_open: number | null;
  tasks_overdue: number | null;
  tasks_due_today: number | null;
  tasks_done: number | null;
  reports_total: number | null;
  reports_latest_month: string | null;
  alerts_total: number | null;
  alerts_unread: number | null;
  classes: DashboardClassSlice[];
  insights: DashboardInsight[];
  /** Any extra numeric counters the backend sent, for the details grid. */
  extra_counts: Record<string, number>;
}

export type BackendTaskStatus = "new" | "doing" | "waiting" | "done";
export type BackendTaskPriority = "high" | "medium" | "low";

export interface BackendTask {
  id: string;
  title: string;
  description: string | null;
  student_id: string | null;
  assignee: string | null;
  assignee_role: string | null;
  class_name: string | null;
  priority: BackendTaskPriority;
  status: BackendTaskStatus;
  due_date: string | null;
  kind: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface TaskCreatePayload {
  title: string;
  description?: string | null;
  student_id?: string | null;
  assignee?: string | null;
  assignee_role?: string | null;
  class_name?: string | null;
  priority: BackendTaskPriority;
  status: BackendTaskStatus;
  due_date?: string | null;
  kind?: string | null;
}

export type TaskUpdatePayload = Partial<TaskCreatePayload>;

/* ---- Reports library (folders of monthly PDF reports) ---- */
export interface ReportLibraryItem {
  student_id: string;
  student_name: string;
  class_name: string;
  month: string;
  risk_level: string;
  risk_level_ar: string;
  risk_percent: number | null;
  plan_status: string;
  pdf_url: string;
  pdf_name: string;
  drive_folder_url: string;
}
export interface ReportLibraryResponse {
  items: ReportLibraryItem[];
  summary: { total: number; with_pdf: number; months: number; classes: number; students: number };
  drive_folder_url: string;
}
