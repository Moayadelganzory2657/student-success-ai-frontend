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
} from "../types/api";

const RAW_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:8000";

export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

// Optional API key gate (backend APP_API_KEY). Visible in the bundle by
// design — a friction barrier only; see SECURITY_AUDIT.md.
const API_KEY = (import.meta.env.VITE_API_KEY as string | undefined) || "";

function withApiKey(init?: RequestInit): RequestInit {
  if (!API_KEY) return init ?? {};
  const headers = new Headers(init?.headers);
  headers.set("X-API-Key", API_KEY);
  return { ...init, headers };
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
    let payload: Partial<APIErrorPayload> = {};
    try {
      payload = (await response.json()) as Partial<APIErrorPayload>;
    } catch {
      // Ignore non-JSON error body
    }
    throw new APIClientError(
      response.status,
      payload.detail || `HTTP ${response.status}`,
      payload.error_code || `HTTP_${response.status}`,
      payload.message_ar || payload.detail || `حدث خطأ من الخادم (HTTP ${response.status}).`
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
