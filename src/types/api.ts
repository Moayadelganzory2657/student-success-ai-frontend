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
  course_alignment_count: number;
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

export interface SourceFramework {
  framework_id: string;
  name_en: string;
  name_ar: string;
  key_principles: string[];
  risk_triggers: string[];
}

export interface VerifiedSourceEntry {
  source_id: string;
  domain: "social_work" | "behavioral_psychology";
  language: string;
  title: string;
  title_ar: string;
  authors: string[];
  year: number;
  publisher: string;
  license: string;
  source_url: string;
  local_file: string;
  local_file_exists?: boolean;
  file_format: string;
  size_bytes: number;
  page_count: number;
  sha256: string;
  citation_apa: string;
  frameworks: SourceFramework[];
}

export interface SourcesManifestResponse {
  version: string;
  generated_at: string;
  verification_policy: string;
  total_sources: number;
  social_work_count: number;
  behavioral_psychology_count: number;
  all_files_present: boolean;
  missing_files: string[];
  sources: VerifiedSourceEntry[];
}

export interface CourseAlignmentEntry {
  course_file: string;
  title_ar: string;
  title_en: string;
  slide_or_question_refs: string[];
  concepts: string[];
  project_modules: string[];
  how_implemented: string;
}

export interface AgenticWorkflowStageAlignment {
  stage_id: string;
  stage_ar: string;
  stage_en: string;
  course_refs: string[];
  project_implementation: string;
}

export interface CourseAlignmentResponse {
  course_name: string;
  course_name_en: string;
  institution: string;
  instructor: string;
  instructor_en: string;
  academic_date: string;
  researcher_profile: {
    undergraduate_degree: string;
    graduate_program: string;
    domain_synthesis: string;
  };
  learning_agentic_ai_4stage_workflow: AgenticWorkflowStageAlignment[];
  sources: CourseAlignmentEntry[];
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
