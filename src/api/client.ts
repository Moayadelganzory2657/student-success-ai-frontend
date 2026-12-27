import type {
  APIErrorPayload,
  BatchPredictionResponse,
  CourseAlignmentResponse,
  HealthResponse,
  HorizonType,
  MetricsSummaryResponse,
  PresetsResponse,
  ReportGenerationResponse,
  ReportRequest,
  RiskLevel,
  SampleStudentsResponse,
  SheetsExportRequest,
  SheetsExportResponse,
  SheetsImportRequest,
  SheetsImportResponse,
  SheetsStatusResponse,
  SinglePredictionResponse,
  SourcesManifestResponse,
  ClassSummaryResponse,
  FollowupEventsResponse,
  SendMonthlyEmailsResponse,
  StudentPdfBatchResponse,
  SyncAccessResponse,
  AiStatusResponse,
  ClassSummaryStructuredResponse,
  DataQualityResponse,
  AskResponse,
  InterventionRow,
  MonthlyRunSummary,
  ReportVerifyResponse,
  RequestCodeResponse,
  SubjectGradeRow,
  VerifyCodeResponse,
} from "../types/api";

/** sessionStorage key shared with AuthContext (kept here to avoid a cycle). */
export const AUTH_TOKEN_STORAGE_KEY = "rs_auth_token";

export function getStoredAuthToken(): string {
  try {
    return sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

const RAW_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:8000";

export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

// Optional API key gate (backend APP_API_KEY). Visible in the bundle by
// design — a friction barrier only; see SECURITY_AUDIT.md.
const API_KEY = (import.meta.env.VITE_API_KEY as string | undefined) || "";

function withApiKey(init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers);
  if (API_KEY) headers.set("X-API-Key", API_KEY);
  const token = getStoredAuthToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return { ...init, headers };
}

/** Normalize list payloads: bare array, {rows}, {items} or a named key. */
function normalizeRows<T>(payload: unknown, namedKey: string): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    for (const key of ["rows", "grades", "items", namedKey]) {
      if (Array.isArray(obj[key])) return obj[key] as T[];
    }
  }
  return [];
}

export class APIClientError extends Error {
  status: number;
  errorCode: string;
  messageAr: string;

  constructor(status: number, detail: string, errorCode: string, messageAr: string) {
    super(detail);
    this.name = "APIClientError";
    this.status = status;
    this.errorCode = errorCode;
    this.messageAr = messageAr;
  }
}

async function requestJSON<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, withApiKey(init));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    throw new APIClientError(
      0,
      `Unable to reach FastAPI backend at ${API_BASE_URL}: ${msg}`,
      "NETWORK_UNREACHABLE",
      `تعذر الاتصال بالخادم الخلفي (${API_BASE_URL}). تأكد من تشغيل خادم FastAPI أو صحة عنوان VITE_API_BASE_URL.`
    );
  }

  if (!response.ok) {
    let payload: Partial<APIErrorPayload> & { detail?: unknown } = {};
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      // Ignore non-JSON error body
    }
    // FastAPI may nest the error object under `detail`
    // (e.g. detail: {error_code: "auth_not_configured", message_ar: ...}).
    let detailText = "";
    let errorCode = payload.error_code || "";
    let messageAr = payload.message_ar || "";
    if (typeof payload.detail === "string") {
      detailText = payload.detail;
    } else if (payload.detail && typeof payload.detail === "object") {
      const nested = payload.detail as Partial<APIErrorPayload>;
      detailText = typeof nested.detail === "string" ? nested.detail : "";
      errorCode = errorCode || nested.error_code || "";
      messageAr = messageAr || nested.message_ar || "";
    }
    if (
      response.status === 401 &&
      getStoredAuthToken() &&
      !path.includes("/auth/")
    ) {
      try {
        window.dispatchEvent(new CustomEvent("rs-auth-expired"));
      } catch {
        // ignore
      }
    }
    throw new APIClientError(
      response.status,
      detailText || errorCode || `HTTP ${response.status}`,
      errorCode || `HTTP_${response.status}`,
      messageAr || detailText || `حدث خطأ من الخادم (HTTP ${response.status}).`
    );
  }

  return (await response.json()) as T;
}

export const apiClient = {
  getHealth(): Promise<HealthResponse> {
    return requestJSON<HealthResponse>("/api/v1/health");
  },

  getMetrics(): Promise<MetricsSummaryResponse> {
    return requestJSON<MetricsSummaryResponse>("/api/v1/metrics");
  },

  getPresets(): Promise<PresetsResponse> {
    return requestJSON<PresetsResponse>("/api/v1/presets");
  },

  getSampleStudents(params: {
    horizon: HorizonType;
    limit?: number;
    offset?: number;
    risk_level?: RiskLevel | null;
  }): Promise<SampleStudentsResponse> {
    const search = new URLSearchParams();
    search.set("horizon", params.horizon);
    search.set("limit", String(params.limit ?? 50));
    search.set("offset", String(params.offset ?? 0));
    if (params.risk_level) {
      search.set("risk_level", params.risk_level);
    }
    return requestJSON<SampleStudentsResponse>(`/api/v1/students/sample?${search.toString()}`);
  },

  getSampleStudentPrediction(
    studentId: string,
    horizon: HorizonType
  ): Promise<SinglePredictionResponse> {
    return requestJSON<SinglePredictionResponse>(
      `/api/v1/students/sample/${encodeURIComponent(studentId)}?horizon=${horizon}`
    );
  },

  predictSingle(
    horizon: HorizonType,
    student: Record<string, unknown>
  ): Promise<SinglePredictionResponse> {
    return requestJSON<SinglePredictionResponse>("/api/v1/predict/single", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ horizon, student }),
    });
  },

  predictBatch(
    horizon: HorizonType,
    students: Record<string, unknown>[]
  ): Promise<BatchPredictionResponse> {
    return requestJSON<BatchPredictionResponse>("/api/v1/predict/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ horizon, students }),
    });
  },

  uploadBatchFile(file: File, horizon: HorizonType): Promise<BatchPredictionResponse> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("horizon", horizon);
    return requestJSON<BatchPredictionResponse>("/api/v1/predict/upload", {
      method: "POST",
      body: formData,
    });
  },

  generateReport(payload: ReportRequest): Promise<ReportGenerationResponse> {
    return requestJSON<ReportGenerationResponse>("/api/v1/reports/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  getSources(): Promise<SourcesManifestResponse> {
    return requestJSON<SourcesManifestResponse>("/api/v1/sources");
  },

  getCourseAlignment(): Promise<CourseAlignmentResponse> {
    return requestJSON<CourseAlignmentResponse>("/api/v1/course-alignment");
  },

  getSheetsStatus(sheetId?: string): Promise<SheetsStatusResponse> {
    const query = sheetId?.trim() ? `?sheet_id=${encodeURIComponent(sheetId.trim())}` : "";
    return requestJSON<SheetsStatusResponse>(`/api/v1/sheets/status${query}`);
  },

  importFromSheets(payload: SheetsImportRequest): Promise<SheetsImportResponse> {
    return requestJSON<SheetsImportResponse>("/api/v1/sheets/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  importSheetsFallbackFile(
    file: File,
    horizon: HorizonType,
    worksheetName = "Students",
    sheetId?: string
  ): Promise<SheetsImportResponse> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("horizon", horizon);
    formData.append("worksheet_name", worksheetName);
    if (sheetId?.trim()) {
      formData.append("sheet_id", sheetId.trim());
    }
    return requestJSON<SheetsImportResponse>("/api/v1/sheets/import", {
      method: "POST",
      body: formData,
    });
  },

  exportToSheets(payload: SheetsExportRequest): Promise<SheetsExportResponse> {
    return requestJSON<SheetsExportResponse>("/api/v1/sheets/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  syncContactsAccess(): Promise<SyncAccessResponse> {
    return requestJSON<SyncAccessResponse>("/api/v1/contacts/sync-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
  },

  sendMonthlyEmails(
    testMode: boolean,
    testEmails: string[],
    month?: string
  ): Promise<SendMonthlyEmailsResponse> {
    return requestJSON<SendMonthlyEmailsResponse>("/api/v1/reports/send-monthly-emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        month: month ?? null,
        test_mode: testMode,
        test_emails: testEmails,
      }),
    });
  },

  classSummary(horizon: HorizonType, className?: string): Promise<ClassSummaryResponse> {
    return requestJSON<ClassSummaryResponse>("/api/v1/reports/class-summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ horizon, class_name: className ?? null, month: null }),
    });
  },

  createFollowupEvents(horizon: HorizonType): Promise<FollowupEventsResponse> {
    return requestJSON<FollowupEventsResponse>("/api/v1/reports/followup-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ horizon, limit: 25 }),
    });
  },

  getAiStatus(): Promise<AiStatusResponse> {
    return requestJSON<AiStatusResponse>("/api/v1/reports/ai-status");
  },

  classSummaryStructured(
    horizon: HorizonType,
    className?: string
  ): Promise<ClassSummaryStructuredResponse> {
    return requestJSON<ClassSummaryStructuredResponse>(
      "/api/v1/reports/class-summary/structured",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ horizon, class_name: className ?? null, month: null }),
      }
    );
  },

  dataQuality(horizon: HorizonType): Promise<DataQualityResponse> {
    return requestJSON<DataQualityResponse>("/api/v1/reports/data-quality", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ horizon }),
    });
  },

  generateMonthlyPdfReports(
    horizon: HorizonType,
    month?: string
  ): Promise<StudentPdfBatchResponse> {
    return requestJSON<StudentPdfBatchResponse>("/api/v1/reports/student-pdf/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ horizon, month: month ?? null, limit: 50 }),
    });
  },

  /* ---- Auth (email one-time code) ---- */
  requestAuthCode(email: string): Promise<RequestCodeResponse> {
    return requestJSON<RequestCodeResponse>("/api/v1/auth/request-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
  },

  verifyAuthCode(email: string, code: string): Promise<VerifyCodeResponse> {
    return requestJSON<VerifyCodeResponse>("/api/v1/auth/verify-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code }),
    });
  },

  /* ---- Public report verification (no auth, no student data) ---- */
  verifyReport(reportNumber: string): Promise<ReportVerifyResponse> {
    return requestJSON<ReportVerifyResponse>(
      `/api/v1/reports/verify/${encodeURIComponent(reportNumber)}`
    );
  },

  /* ---- Monthly run + management Q&A ---- */
  monthlyRun(month: string, offset: number, limit: number): Promise<MonthlyRunSummary> {
    return requestJSON<MonthlyRunSummary>("/api/v1/reports/monthly-run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month, offset, limit }),
    });
  },

  async askQuestion(question: string): Promise<AskResponse> {
    const r = await requestJSON<AskResponse & { answer_ar?: string }>("/api/v1/reports/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    return { ...r, answer: r.answer ?? r.answer_ar ?? "" };
  },

  /* ---- Interventions ---- */
  async listInterventions(studentId: string): Promise<InterventionRow[]> {
    const payload = await requestJSON<unknown>(
      `/api/v1/interventions?student_id=${encodeURIComponent(studentId)}`
    );
    return normalizeRows<InterventionRow>(payload, "interventions");
  },

  createIntervention(payload: {
    student_id: string;
    action: string;
    result?: string;
  }): Promise<InterventionRow> {
    return requestJSON<InterventionRow>("/api/v1/interventions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  /* ---- Subject grades ---- */
  async listSubjectGrades(studentId: string, month: string): Promise<SubjectGradeRow[]> {
    const search = new URLSearchParams({ student_id: studentId, month });
    const payload = await requestJSON<unknown>(`/api/v1/subject-grades?${search.toString()}`);
    return normalizeRows<SubjectGradeRow>(payload, "subject_grades");
  },

  createSubjectGrade(payload: {
    student_id: string;
    month: string;
    subject: string;
    grade_percent: number;
    teacher_notes?: string;
  }): Promise<SubjectGradeRow> {
    return requestJSON<SubjectGradeRow>("/api/v1/subject-grades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },
};

export function downloadBase64File(base64Data: string, filename: string, mimeType: string): void {
  const binary = atob(base64Data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(content: string, filename: string, mimeType = "text/markdown;charset=utf-8"): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
