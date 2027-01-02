import type {
  APIErrorPayload,
  BatchPredictionResponse,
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
  AuditLogResponse,
  ExplainResponse,
  FairnessResponse,
  InterventionImpactResponse,
  ModelEvaluationResponse,
  ResearchExportResponse,
  AbstractResponse,
  ModelDriftResponse,
  AdminUser,
  AdminUserCreate,
  AdminUserScope,
  AdminUserUpdate,
  UserRole,
} from "../types/api";
import { normalizeRiskLevel } from "../lib/arabic";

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
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  "https://student-success-ai-backend-production.up.railway.app";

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

/* ---- Admin users: tolerant read-side normalization. The write side sends
   exactly {name,email,role,scope,class_name,student_id,active}; reads also
   accept is_active / class / student aliases and {users:[...]} wrappers so
   the page works whatever shape the backend settles on. ---- */
const ADMIN_ROLES: UserRole[] = ["admin", "counselor", "teacher", "parent"];

export function scopeForRole(role: UserRole): AdminUserScope {
  if (role === "teacher") return "class";
  if (role === "parent") return "student";
  return "all";
}

function asTrimmedString(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
}

function asActiveFlag(raw: Record<string, unknown>): boolean {
  const value = raw.active ?? raw.is_active ?? raw.enabled;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (["false", "0", "no", "inactive", "disabled", "معطّل", "معطل"].includes(v))
      return false;
    if (["true", "1", "yes", "active", "enabled", "مفعّل", "مفعل"].includes(v))
      return true;
  }
  const status = asTrimmedString(raw.status).toLowerCase();
  if (["inactive", "disabled", "deactivated"].includes(status)) return false;
  return true;
}

function normalizeAdminUser(payload: unknown): AdminUser | null {
  if (!payload || typeof payload !== "object") return null;
  const outer = payload as Record<string, unknown>;
  const raw =
    outer.user && typeof outer.user === "object"
      ? (outer.user as Record<string, unknown>)
      : outer;
  const email = asTrimmedString(raw.email);
  const name = asTrimmedString(raw.name);
  if (!email && !name) return null;
  const roleRaw = asTrimmedString(raw.role).toLowerCase() as UserRole;
  const role = ADMIN_ROLES.includes(roleRaw) ? roleRaw : "teacher";
  const scopeRaw = asTrimmedString(raw.scope).toLowerCase();
  const scope: AdminUserScope =
    scopeRaw === "all" || scopeRaw === "class" || scopeRaw === "student"
      ? scopeRaw
      : scopeForRole(role);
  const className = asTrimmedString(raw.class_name ?? raw.class ?? raw.className);
  const studentId = asTrimmedString(raw.student_id ?? raw.student ?? raw.studentId);
  return {
    id:
      typeof raw.id === "string" || typeof raw.id === "number" ? raw.id : null,
    name,
    email,
    role,
    scope,
    class_name: className || null,
    student_id: studentId || null,
    active: asActiveFlag(raw),
  };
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

const hasArabicText = (s: string): boolean => /[\u0600-\u06FF]/.test(s);

/**
 * Arabic message for an API failure. Preference order: the backend's
 * `message_ar`, then a known error_code / English detail mapped client-side,
 * then a generic Arabic message by HTTP status. Raw English detail text is
 * kept only on Error.message for diagnostics and is never shown to users.
 */
function arabicErrorMessage(
  status: number,
  errorCode: string,
  detailText: string,
  messageAr: string
): string {
  if (messageAr && hasArabicText(messageAr)) return messageAr;
  if (detailText && hasArabicText(detailText)) return detailText;
  const code = errorCode.toLowerCase();
  const detail = detailText.toLowerCase();
  const has = (...needles: string[]) =>
    needles.some((n) => code.includes(n) || detail.includes(n));
  if (has("auth_not_configured"))
    return "تسجيل الدخول بالبريد غير مُفعَّل بعد على الخادم (لم تُضبط إعدادات المصادقة).";
  if (has("invalid_code", "code_expired", "expired_code", "invalid or expired"))
    return "رمز التحقق غير صحيح أو منتهي الصلاحية. اطلب رمزًا جديدًا وحاول مرة أخرى.";
  if (has("not_registered", "unknown_email", "email_not_found", "not found in contacts"))
    return "هذا البريد غير مسجل لدى المدرسة. تأكد من البريد أو تواصل مع إدارة المدرسة.";
  if (has("rate_limit", "too_many", "quota"))
    return "تم تجاوز حد المحاولات أو الاستخدام مؤقتًا. انتظر قليلًا ثم حاول مرة أخرى.";
  if (has("unauthorized", "invalid_token", "token_expired", "session_expired", "not authenticated"))
    return "انتهت جلسة الدخول أو لم يتم التحقق من هويتك. سجّل الدخول مرة أخرى.";
  if (has("forbidden", "permission", "not_allowed", "insufficient"))
    return "ليست لديك صلاحية لتنفيذ هذا الإجراء بحسابك الحالي.";
  if (has("last_admin", "last admin", "only admin"))
    return "لا يمكن تنفيذ هذا الإجراء: يجب أن يبقى حساب إدارة واحد مفعَّل على الأقل.";
  if (has("already_exists", "already exists", "duplicate", "unique"))
    return "هذا البريد الإلكتروني مسجل مسبقًا لمستخدم آخر. تأكد من البريد أو عدّل المستخدم الموجود.";
  if (has("not_found", "report not found", "student not found"))
    return "لم يتم العثور على العنصر المطلوب. تأكد من الرقم أو المعرّف وحاول مرة أخرى.";
  if (has("validation", "invalid_input", "unprocessable", "field required", "missing required"))
    return "بعض البيانات المُدخلة ناقصة أو غير صالحة. راجع الحقول وحاول مرة أخرى.";
  if (has("sheets", "spreadsheet", "worksheet", "gspread"))
    return "تعذر الوصول إلى جدول البيانات. تأكد من معرّف الجدول واسم الورقة وصلاحيات المشاركة.";
  if (has("credentials", "service_account", "invalid_grant"))
    return "بيانات اعتماد الربط غير صالحة أو غير مضبوطة على الخادم.";
  if (has("timeout", "timed out"))
    return "انتهت مهلة الاتصال بالخادم. حاول مرة أخرى بعد قليل.";
  if (has("network", "connection", "unreachable"))
    return "تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.";
  if (has("file", "upload", "csv", "xlsx", "parse"))
    return "تعذر قراءة الملف المرفوع. تأكد من صيغته وأعمدته ثم حاول مرة أخرى.";
  if (status === 400) return "الطلب غير صالح. راجع البيانات المُدخلة وحاول مرة أخرى.";
  if (status === 401) return "انتهت جلسة الدخول. سجّل الدخول مرة أخرى للمتابعة.";
  if (status === 403) return "ليست لديك صلاحية لتنفيذ هذا الإجراء بحسابك الحالي.";
  if (status === 404) return "لم يتم العثور على العنصر المطلوب.";
  if (status === 409) return "يوجد تعارض مع بيانات مسجلة مسبقًا. حدّث الصفحة وحاول مرة أخرى.";
  if (status === 422)
    return "بعض البيانات المُدخلة ناقصة أو غير صالحة. راجع الحقول وحاول مرة أخرى.";
  if (status === 429) return "طلبات كثيرة في وقت قصير. انتظر قليلًا ثم حاول مرة أخرى.";
  if (status >= 500) return "حدث خطأ في الخادم. حاول مرة أخرى بعد قليل.";
  return "حدث خطأ غير متوقع. حاول مرة أخرى.";
}

/** Canonicalize enum-like fields in a response (risk_level "high" → "High",
 *  role "Admin" → "admin") so filters/badges work whatever casing or Arabic
 *  label the backend/sheet sends. No other value is touched. */
function normalizeEnums<T>(value: T): T {
  if (Array.isArray(value)) {
    value.forEach((item) => normalizeEnums(item));
    return value;
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    for (const [key, v] of Object.entries(obj)) {
      if (key === "risk_level" && typeof v === "string") {
        obj[key] = normalizeRiskLevel(v) ?? v;
      } else if ((key === "role" || key === "horizon" || key === "scope") && typeof v === "string") {
        obj[key] = v.trim().toLowerCase();
      } else {
        normalizeEnums(v);
      }
    }
  }
  return value;
}

async function requestJSON<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, withApiKey(init));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    throw new APIClientError(
      0,
      `Unable to reach backend at ${API_BASE_URL}: ${msg}`,
      "NETWORK_UNREACHABLE",
      "تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى، أو تابع بالوضع التجريبي إن كان متاحًا."
    );
  }

  if (!response.ok) {
    let payload: Omit<Partial<APIErrorPayload>, "detail"> & { detail?: unknown; message?: unknown } = {};
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      // Ignore non-JSON error body
    }
    // The backend may nest the error object under `detail`
    // (e.g. detail: {error_code: "auth_not_configured", message_ar: ...}),
    // or return FastAPI validation errors as detail: [{msg, loc}, ...].
    let detailText = "";
    let errorCode = payload.error_code || "";
    let messageAr = payload.message_ar || "";
    if (typeof payload.message === "string" && !detailText) detailText = payload.message;
    if (typeof payload.detail === "string") {
      detailText = payload.detail;
    } else if (Array.isArray(payload.detail)) {
      detailText = payload.detail
        .map((item) =>
          item && typeof item === "object" && "msg" in item
            ? String((item as { msg: unknown }).msg)
            : ""
        )
        .filter(Boolean)
        .join("; ");
      errorCode = errorCode || "validation_error";
    } else if (payload.detail && typeof payload.detail === "object") {
      const nested = payload.detail as Partial<APIErrorPayload> & { message?: unknown };
      detailText =
        typeof nested.detail === "string"
          ? nested.detail
          : typeof nested.message === "string"
            ? nested.message
            : detailText;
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
      arabicErrorMessage(response.status, errorCode, detailText, messageAr)
    );
  }

  // 204 / empty body (e.g. DELETE) has no JSON to parse.
  const text = await response.text();
  if (!text.trim()) return undefined as T;
  try {
    return normalizeEnums(JSON.parse(text) as T);
  } catch {
    throw new APIClientError(
      response.status,
      "Response body was not valid JSON",
      "INVALID_JSON_RESPONSE",
      "وصلت استجابة غير صالحة من الخادم. حاول مرة أخرى بعد قليل."
    );
  }
}

export interface BlobDownload {
  blob: Blob;
  filename: string;
}

/** Filename from Content-Disposition (RFC 5987 filename* first), else fallback. */
function dispositionFilename(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const star = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // fall through to plain filename
    }
  }
  const plain = header.match(/filename="?([^";]+)"?/i);
  return plain ? plain[1].trim() : fallback;
}

/** Authenticated binary download (PDF/XLSX/ZIP) with the same Arabic error
 *  mapping as requestJSON. Auth + API-key headers come from withApiKey. */
async function requestBlob(
  path: string,
  fallbackFilename: string,
  init?: RequestInit
): Promise<BlobDownload> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, withApiKey(init));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    throw new APIClientError(
      0,
      `Unable to reach backend at ${API_BASE_URL}: ${msg}`,
      "NETWORK_UNREACHABLE",
      "تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى."
    );
  }
  if (!response.ok) {
    let detailText = "";
    let errorCode = "";
    let messageAr = "";
    try {
      const payload = (await response.json()) as {
        detail?: unknown;
        error_code?: string;
        message_ar?: string;
      };
      errorCode = payload.error_code || "";
      messageAr = payload.message_ar || "";
      if (typeof payload.detail === "string") detailText = payload.detail;
      else if (payload.detail && typeof payload.detail === "object") {
        const nested = payload.detail as { error_code?: string; message_ar?: string; detail?: string };
        errorCode = errorCode || nested.error_code || "";
        messageAr = messageAr || nested.message_ar || "";
        detailText = typeof nested.detail === "string" ? nested.detail : detailText;
      }
    } catch {
      // Non-JSON error body — status-based Arabic message below.
    }
    if (response.status === 401 && getStoredAuthToken() && !path.includes("/auth/")) {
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
      arabicErrorMessage(response.status, errorCode, detailText, messageAr)
    );
  }
  return {
    blob: await response.blob(),
    filename: dispositionFilename(response.headers.get("Content-Disposition"), fallbackFilename),
  };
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
    worksheetName = "الطلاب",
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
    source_reference?: string;
    confirmed?: boolean;
    confirm_reason?: string;
    verification_flags?: string[];
  }): Promise<SubjectGradeRow> {
    return requestJSON<SubjectGradeRow>("/api/v1/subject-grades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  /* ---- Academic quality: evaluation / explain / fairness / impact /
     research export / audit. Auth + API-key headers come from withApiKey
     inside requestJSON, same as every other method. ---- */
  getModelEvaluation(): Promise<ModelEvaluationResponse> {
    return requestJSON<ModelEvaluationResponse>("/api/v1/model/evaluation");
  },

  explainPrediction(
    horizon: HorizonType,
    student: Record<string, unknown>
  ): Promise<ExplainResponse> {
    return requestJSON<ExplainResponse>("/api/v1/predict/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student, horizon }),
    });
  },

  /** Pass the current cohort when available; omit for an empty body so the
   *  backend falls back to its own stored cohort. */
  modelFairness(students?: Record<string, unknown>[]): Promise<FairnessResponse> {
    return requestJSON<FairnessResponse>("/api/v1/model/fairness", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(students && students.length > 0 ? { students } : {}),
    });
  },

  /** Omit months to discover available_months; pass both to compare. */
  interventionImpact(
    monthA?: string,
    monthB?: string
  ): Promise<InterventionImpactResponse> {
    return requestJSON<InterventionImpactResponse>("/api/v1/reports/intervention-impact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        monthA && monthB ? { month_a: monthA, month_b: monthB } : {}
      ),
    });
  },

  exportResearch(
    students: Record<string, unknown>[],
    pseudonymize: boolean
  ): Promise<ResearchExportResponse> {
    return requestJSON<ResearchExportResponse>("/api/v1/export/research", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ students, pseudonymize }),
    });
  },

  getAuditLog(limit = 200): Promise<AuditLogResponse> {
    return requestJSON<AuditLogResponse>(`/api/v1/audit?limit=${limit}`);
  },

  /* ---- Quality upgrades: drift / publication / abstract / user manual.
     Empty JSON bodies: the backend computes from its stored cohort and
     evaluation, mirroring the fairness fallback convention. ---- */
  getModelDrift(): Promise<ModelDriftResponse> {
    return requestJSON<ModelDriftResponse>("/api/v1/model/drift");
  },

  /** Staff-only PDF user manual; auth header required, so blob fetch. */
  downloadUserManual(): Promise<BlobDownload> {
    return requestBlob("/api/v1/docs/user-manual.pdf", "sanad-user-manual.pdf");
  },

  /** Publication workbook (xlsx/zip) for research writing. */
  exportPublication(): Promise<BlobDownload> {
    return requestBlob("/api/v1/export/publication", "sanad-publication.xlsx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
  },

  generateAbstract(): Promise<AbstractResponse> {
    return requestJSON<AbstractResponse>("/api/v1/export/abstract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
  },

  /* ---- Admin user management (admin only). Auth + API-key headers come
     from withApiKey inside requestJSON, same as every other method.
     Create/update resolve to the server's user record when it returns one,
     or null when it only acknowledges (caller falls back to what it sent). */
  async listAdminUsers(): Promise<AdminUser[]> {
    const payload = await requestJSON<unknown>("/api/v1/admin/users");
    return normalizeRows<unknown>(payload, "users")
      .map((row) => normalizeAdminUser(row))
      .filter((user): user is AdminUser => user !== null);
  },

  async createAdminUser(payload: AdminUserCreate): Promise<AdminUser | null> {
    const res = await requestJSON<unknown>("/api/v1/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return normalizeAdminUser(res);
  },

  async updateAdminUser(
    identifier: string | number,
    payload: AdminUserUpdate
  ): Promise<AdminUser | null> {
    const res = await requestJSON<unknown>(
      `/api/v1/admin/users/${encodeURIComponent(String(identifier))}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return normalizeAdminUser(res);
  },

  async deleteAdminUser(identifier: string | number): Promise<void> {
    await requestJSON<unknown>(
      `/api/v1/admin/users/${encodeURIComponent(String(identifier))}`,
      { method: "DELETE" }
    );
  },
};

export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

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
