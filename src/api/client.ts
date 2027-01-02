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
  ExtractResultResponse,
  ExtractedField,
  ExtractedSubjectGrade,
  ArchiveAuditEntry,
  ArchiveIntervention,
  ArchiveReportSection,
  RiskHistoryPoint,
  StudentArchive,
  ReportLibraryResponse,
  StudentNote,
  AutomationApproval,
  AutomationDecideResponse,
  AutomationPipeline,
  AutomationRun,
  AutomationRunResponse,
  AutomationRunStatus,
  AutomationScheduleEntry,
  AutomationStatusResponse,
  BackendTask,
  BackendTaskPriority,
  BackendTaskStatus,
  DashboardClassSlice,
  DashboardInsight,
  DashboardSummary,
  TaskCreatePayload,
  TaskUpdatePayload,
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

/* ---- Result-sheet extraction: tolerant read-side normalization.
   Accepts fields as a map ({G1: {value, confidence}} or {G1: 12}), as a
   list ([{field, value, confidence}]), under fields / extracted_fields /
   extracted / data / result / values / student / payload; confidence as
   0–1 or 0–100, inline or in a sibling confidence map; missing under
   missing / missing_fields / missing_essential. Name-like keys are always
   dropped (privacy: no names leave the extractor into the form). ---- */
const NAME_LIKE_KEYS = new Set([
  "name", "student_name", "full_name", "studentname", "parent_name",
  "guardian_name", "الاسم", "اسم_الطالب", "اسم الطالب",
]);

function asConfidence(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value.replace("%", "")) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const pct = Math.abs(n) <= 1 ? n * 100 : n;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

function asFieldValue(value: unknown): string | number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value.trim());
    return Number.isFinite(n) && /^[+-]?[\d.]+$/.test(value.trim())
      ? n
      : value.trim();
  }
  if (typeof value === "boolean") return value ? "yes" : "no";
  return null;
}

function normalizeExtractResult(payload: unknown): ExtractResultResponse {
  const root =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};
  const containerKeys = [
    "fields", "extracted_fields", "extracted", "data", "result",
    "values", "student", "payload",
  ];
  let rawFields: unknown = null;
  for (const key of containerKeys) {
    const v = root[key];
    if (v && typeof v === "object") { rawFields = v; break; }
  }
  if (!rawFields) rawFields = root;

  const confMapRaw =
    root.confidence ?? root.confidences ?? root.field_confidence ??
    root.confidence_by_field;
  const confMap =
    confMapRaw && typeof confMapRaw === "object" && !Array.isArray(confMapRaw)
      ? (confMapRaw as Record<string, unknown>)
      : {};

  const fields: Record<string, ExtractedField> = {};
  const put = (key: string, rawValue: unknown, rawConf: unknown) => {
    const name = key.trim();
    if (!name || NAME_LIKE_KEYS.has(name.toLowerCase())) return;
    const value = asFieldValue(rawValue);
    if (value === null) return;
    fields[name] = {
      value,
      confidence: asConfidence(rawConf) ?? asConfidence(confMap[name]),
    };
  };

  if (Array.isArray(rawFields)) {
    for (const item of rawFields) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const key = o.field ?? o.name ?? o.key ?? o.feature;
      if (typeof key === "string") {
        put(key, o.value ?? o.val ?? o.extracted_value,
          o.confidence ?? o.score ?? o.confidence_percent);
      }
    }
  } else if (rawFields && typeof rawFields === "object") {
    for (const [key, v] of Object.entries(rawFields as Record<string, unknown>)) {
      if (v && typeof v === "object" && !Array.isArray(v)) {
        const o = v as Record<string, unknown>;
        if ("value" in o || "val" in o || "extracted_value" in o) {
          put(key, o.value ?? o.val ?? o.extracted_value,
            o.confidence ?? o.score ?? o.confidence_percent);
        }
      } else {
        put(key, v, undefined);
      }
    }
  }

  const missingRaw =
    root.missing ?? root.missing_fields ?? root.missing_essential ?? [];
  const missing: string[] = [];
  if (Array.isArray(missingRaw)) {
    for (const item of missingRaw) {
      const key =
        typeof item === "string"
          ? item
          : item && typeof item === "object"
            ? ((item as Record<string, unknown>).field ??
               (item as Record<string, unknown>).name ??
               (item as Record<string, unknown>).key)
            : null;
      if (typeof key === "string" && key.trim() &&
          !NAME_LIKE_KEYS.has(key.trim().toLowerCase())) {
        missing.push(key.trim());
      }
    }
  }

  const warningsRaw = root.warnings ?? root.warnings_ar ?? root.notes ?? [];
  const warnings: string[] = Array.isArray(warningsRaw)
    ? warningsRaw.filter(
        (w): w is string => typeof w === "string" && w.trim() !== ""
      )
    : typeof warningsRaw === "string" && warningsRaw.trim() !== ""
      ? [warningsRaw.trim()]
      : [];

  const gradesRaw = root.subject_grades ?? root.subjectGrades ?? root.grades;
  const subjectGrades: ExtractedSubjectGrade[] = [];
  if (Array.isArray(gradesRaw)) {
    for (const item of gradesRaw) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const subject = o.subject ?? o.name ?? o.subject_ar;
      const grade = asFieldValue(o.grade ?? o.score ?? o.value ?? o.grade_percent);
      if (typeof subject === "string" && subject.trim() && grade !== null) {
        subjectGrades.push({
          subject: subject.trim(),
          grade,
          confidence: asConfidence(o.confidence ?? o.score_confidence),
        });
      }
    }
  }

  return { fields, missing, warnings, subjectGrades };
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

/* ---- Student archive: tolerant read-side normalization. Accepts alias
   keys (reports/grades/audit_log/activity/…), percent or 0–1 probability,
   string numbers, {archive:{…}} wrappers; unknown fields are dropped. ---- */
type RawObj = Record<string, unknown>;
const asObj = (v: unknown): RawObj =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as RawObj) : {};
const pick = (o: RawObj, ...keys: string[]): unknown => {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k];
  return undefined;
};
const pickStr = (o: RawObj, ...keys: string[]): string | null => {
  const v = pick(o, ...keys);
  return typeof v === "string" && v.trim() ? v.trim()
    : typeof v === "number" ? String(v) : null;
};
const pickNum = (o: RawObj, ...keys: string[]): number | null => {
  const v = pick(o, ...keys);
  const n = typeof v === "string" ? Number(v.replace("%", "")) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
/** Percent field that may arrive as a 0–1 probability. */
const pickPct = (o: RawObj, ...keys: string[]): number | null => {
  const n = pickNum(o, ...keys);
  if (n === null) return null;
  const pct = n > 0 && n <= 1 ? n * 100 : n;
  return Math.max(0, Math.min(100, Math.round(pct * 10) / 10));
};
const pickRows = (o: RawObj, ...keys: string[]): RawObj[] => {
  for (const k of keys) {
    const v = o[k];
    if (Array.isArray(v)) return v.map(asObj);
    if (v && typeof v === "object") {
      const inner = normalizeRows<unknown>(v, k);
      if (inner.length) return inner.map(asObj);
    }
  }
  return [];
};
const pickId = (o: RawObj): string | number | undefined => {
  const v = pick(o, "id", "_id", "note_id", "intervention_id");
  return typeof v === "string" || typeof v === "number" ? v : undefined;
};
const pickDate = (o: RawObj): string | null =>
  pickStr(o, "created_at", "time", "timestamp", "date", "generated_at", "issued_at", "updated_at");
const pickAuthor = (o: RawObj): string | null =>
  pickStr(o, "created_by", "author", "actor", "by", "user", "email", "teacher", "name");

function normalizeNote(raw: unknown): StudentNote | null {
  const o = asObj(raw);
  const inner = asObj(pick(o, "note", "data", "result"));
  const src = Object.keys(inner).length ? inner : o;
  const text = pickStr(src, "text", "note", "body", "content", "message");
  if (!text) return null;
  return { id: pickId(src), text, created_at: pickDate(src), created_by: pickAuthor(src) };
}

function normalizeStudentArchive(payload: unknown, fallbackId: string): StudentArchive {
  const root = asObj(payload);
  const wrapped = asObj(pick(root, "archive", "data", "result"));
  const o = Object.keys(wrapped).length && !root.report_sections && !root.reports ? wrapped : root;

  const report_sections: ArchiveReportSection[] = pickRows(
    o, "report_sections", "reports", "monthly_reports", "sections"
  ).map((r) => {
    const meta = asObj(pick(r, "meta", "metadata"));
    const pdf = pickStr(r, "pdf_url", "pdf", "url", "file_url", "download_url")
      ?? pickStr(meta, "pdf_url", "pdf", "url", "file_url", "download_url");
    return {
      month: pickStr(r, "month", "period", "month_key") ?? "",
      generated_at: pickStr(r, "generated_at", "issued_at", "created_at", "date"),
      risk_level: pickStr(r, "risk_level", "level"),
      risk_percent: pickPct(r, "risk_percent", "risk_percentage", "risk_probability", "risk"),
      report_text: pickStr(r, "report_text", "text", "content", "markdown", "body", "report") ?? "",
      meta,
      pdf_url: pdf && /^https?:\/\//.test(pdf) ? pdf : null,
      report_number: pickStr(r, "report_number", "number") ?? pickStr(meta, "report_number", "number"),
    };
  }).filter((r) => r.month || r.report_text);

  const interventions: ArchiveIntervention[] = pickRows(
    o, "interventions", "tasks", "followups", "follow_ups", "actions"
  ).map((r) => ({
    id: pickId(r),
    action: pickStr(r, "action", "title", "name", "description", "task", "intervention") ?? "",
    result: pickStr(r, "result", "outcome", "notes", "note", "feedback"),
    status: pickStr(r, "status", "state"),
    due_date: pickStr(r, "due_date", "due", "deadline", "scheduled_at"),
    created_at: pickDate(r),
    created_by: pickAuthor(r),
  })).filter((r) => r.action);

  const subject_grades: SubjectGradeRow[] = pickRows(
    o, "subject_grades", "grades", "subjectGrades"
  ).map((r) => ({
    id: pickId(r),
    student_id: pickStr(r, "student_id") ?? fallbackId,
    month: pickStr(r, "month", "period") ?? "",
    subject: pickStr(r, "subject", "subject_ar", "name") ?? "",
    grade_percent: pickPct(r, "grade_percent", "grade", "percent", "score", "value") ?? 0,
    teacher_notes: pickStr(r, "teacher_notes", "notes", "note", "comment"),
    created_at: pickDate(r),
  })).filter((r) => r.subject);

  const audit: ArchiveAuditEntry[] = pickRows(
    o, "audit", "audit_log", "activity", "events", "history_log"
  ).map((r) => {
    const details = pick(r, "details", "detail", "description", "message");
    return {
      time: pickDate(r),
      actor: pickAuthor(r),
      role: pickStr(r, "role", "actor_role"),
      action: pickStr(r, "action", "event", "type", "event_type") ?? "",
      target: pickStr(r, "target", "entity", "resource"),
      details: typeof details === "string" ? details
        : details && typeof details === "object" ? JSON.stringify(details) : null,
    };
  }).filter((r) => r.action || r.time);

  const notes = pickRows(o, "notes", "student_notes", "remarks")
    .map(normalizeNote)
    .filter((n): n is StudentNote => n !== null);

  let risk_history: RiskHistoryPoint[] = pickRows(
    o, "risk_history", "riskHistory", "history", "risk_trend"
  ).map((r) => ({
    month: pickStr(r, "month", "period", "date") ?? "",
    risk_percent: pickPct(r, "risk_percent", "risk_percentage", "risk_probability", "risk", "value") ?? -1,
    risk_level: pickStr(r, "risk_level", "level"),
  })).filter((r) => r.month && r.risk_percent >= 0);
  if (!risk_history.length) {
    risk_history = report_sections
      .filter((r) => r.month && r.risk_percent !== null)
      .map((r) => ({ month: r.month, risk_percent: r.risk_percent as number, risk_level: r.risk_level }));
  }
  risk_history.sort((a, b) => a.month.localeCompare(b.month));
  report_sections.sort((a, b) => b.month.localeCompare(a.month));

  const countsRaw = asObj(pick(o, "counts", "totals", "summary_counts"));
  const counts: Record<string, number> = {};
  for (const [k, v] of Object.entries(countsRaw)) {
    const n = typeof v === "string" ? Number(v) : v;
    if (typeof n === "number" && Number.isFinite(n)) counts[k] = n;
  }
  if (!Object.keys(counts).length) {
    counts.reports = report_sections.length;
    counts.interventions = interventions.length;
    counts.subject_grades = subject_grades.length;
    counts.notes = notes.length;
    counts.audit = audit.length;
  }

  const errors: Record<string, string> = {};
  const errorsRaw = pick(o, "errors", "section_errors", "warnings");
  if (Array.isArray(errorsRaw)) {
    errorsRaw.forEach((e, i) => {
      const s = typeof e === "string" ? e : pickStr(asObj(e), "message", "error", "detail");
      if (s) errors[String(i)] = s;
    });
  } else {
    for (const [k, v] of Object.entries(asObj(errorsRaw))) {
      if (typeof v === "string" && v.trim()) errors[k] = v;
      else if (v) errors[k] = pickStr(asObj(v), "message", "error", "detail") ?? String(v);
    }
  }

  return {
    student_id: pickStr(o, "student_id", "id") ?? fallbackId,
    report_sections, interventions, subject_grades, audit, notes,
    risk_history, counts, errors,
  };
}

/* ---- Automation center: tolerant read-side normalization. Pipeline ids
   are canonicalized from common aliases, statuses from synonyms, and
   list payloads may be bare arrays, named keys, or id→object maps, so
   the page works whatever shape the backend settles on. ---- */
const PIPELINE_ALIASES: Record<string, string> = {
  extract: "extract_results",
  extraction: "extract_results",
  results_extraction: "extract_results",
  extract_result: "extract_results",
  ai_extraction: "extract_results",
  risk: "risk_scan",
  risk_check: "risk_scan",
  risk_scoring: "risk_scan",
  scoring: "risk_scan",
  interventions: "intervention_suggestions",
  intervention: "intervention_suggestions",
  suggest_interventions: "intervention_suggestions",
  reports: "monthly_reports",
  monthly: "monthly_reports",
  monthly_report: "monthly_reports",
  sync_access: "access_sync",
  permissions_sync: "access_sync",
  contacts_sync: "access_sync",
  sync_permissions: "access_sync",
  quality: "data_quality",
  dataquality: "data_quality",
};

const canonicalPipelineId = (raw: string): string => {
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return PIPELINE_ALIASES[key] ?? key;
};

function normalizeRunStatus(raw: unknown): AutomationRunStatus {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (["running", "in_progress", "inprogress", "processing", "started"].includes(v))
    return "running";
  if (["queued", "pending", "waiting", "scheduled"].includes(v)) return "queued";
  if (["success", "succeeded", "ok", "completed", "complete", "done", "finished"].includes(v))
    return "success";
  if (["failed", "failure", "error", "errored", "cancelled", "canceled"].includes(v))
    return "failed";
  if (["disabled", "off", "paused", "inactive"].includes(v)) return "disabled";
  if (["idle", "ready", "never", "not_run", "enabled", "active"].includes(v)) return "idle";
  return "unknown";
}

/** Rows from an array, a named key, or an id→object map (id injected). */
function automationRows(payload: unknown, ...keys: string[]): RawObj[] {
  const root = asObj(payload);
  const wrapped = asObj(pick(root, "data", "result", "status"));
  const src = Object.keys(wrapped).length && !keys.some((k) => k in root) ? wrapped : root;
  if (Array.isArray(payload)) return payload.map(asObj);
  for (const key of keys) {
    const v = src[key];
    if (Array.isArray(v)) return v.map(asObj);
    if (v && typeof v === "object") {
      return Object.entries(v as RawObj).map(([id, row]) => ({ id, ...asObj(row) }));
    }
  }
  return [];
}

function normalizeAutomationPipeline(raw: RawObj): AutomationPipeline | null {
  const idRaw = pickStr(raw, "id", "pipeline", "name", "key", "slug");
  if (!idRaw) return null;
  return {
    id: canonicalPipelineId(idRaw),
    label_ar: pickStr(raw, "label_ar", "name_ar", "label", "title_ar", "title"),
    status: normalizeRunStatus(pick(raw, "status", "state", "last_status")),
    last_run_at: pickStr(raw, "last_run_at", "last_run", "finished_at", "completed_at"),
    next_run_at: pickStr(raw, "next_run_at", "next_run", "next_scheduled_at"),
    schedule_ar: pickStr(raw, "schedule_ar", "schedule", "cron_ar", "frequency_ar"),
    detail_ar: pickStr(raw, "detail_ar", "detail", "summary_ar", "message_ar", "description_ar"),
    pending_count: pickNum(raw, "pending_count", "pending", "pending_approvals"),
  };
}

function normalizeAutomationRun(raw: RawObj): AutomationRun | null {
  const pipelineRaw = pickStr(raw, "pipeline", "pipeline_id", "name", "job");
  if (!pipelineRaw) return null;
  return {
    id: pickId(raw),
    pipeline: canonicalPipelineId(pipelineRaw),
    status: normalizeRunStatus(pick(raw, "status", "state", "result")),
    started_at: pickStr(raw, "started_at", "start_at", "created_at", "time", "timestamp"),
    finished_at: pickStr(raw, "finished_at", "completed_at", "ended_at"),
    triggered_by: pickStr(raw, "triggered_by", "created_by", "actor", "by", "source"),
    summary_ar: pickStr(raw, "summary_ar", "summary", "detail_ar", "detail", "message_ar", "message"),
  };
}

function normalizeAutomationStatus(payload: unknown): AutomationStatusResponse {
  const root = asObj(payload);
  const wrapped = asObj(pick(root, "data", "result"));
  const src = Object.keys(wrapped).length && !root.pipelines ? wrapped : root;
  const pipelines = automationRows(payload, "pipelines", "jobs", "tasks")
    .map(normalizeAutomationPipeline)
    .filter((p): p is AutomationPipeline => p !== null);
  const schedule: AutomationScheduleEntry[] = automationRows(payload, "schedule", "schedules", "cron")
    .map((r) => {
      const pipelineRaw = pickStr(r, "pipeline", "pipeline_id", "id", "name", "job");
      if (!pipelineRaw) return null;
      const enabledRaw = pick(r, "enabled", "active", "is_enabled");
      return {
        pipeline: canonicalPipelineId(pipelineRaw),
        label_ar: pickStr(r, "label_ar", "name_ar", "label", "title_ar"),
        schedule_ar: pickStr(r, "schedule_ar", "schedule", "cron_ar", "frequency_ar", "cron"),
        next_run_at: pickStr(r, "next_run_at", "next_run", "next_scheduled_at"),
        enabled: typeof enabledRaw === "boolean" ? enabledRaw : null,
      };
    })
    .filter((s): s is AutomationScheduleEntry => s !== null);
  const recent_runs = automationRows(payload, "recent_runs", "runs", "history", "log")
    .map(normalizeAutomationRun)
    .filter((r): r is AutomationRun => r !== null);
  return {
    pipelines,
    schedule,
    recent_runs,
    pending_approvals: pickNum(src, "pending_approvals", "pending_count", "approvals_pending"),
    updated_at: pickStr(src, "updated_at", "generated_at", "checked_at"),
  };
}

function normalizeAutomationApproval(raw: RawObj): AutomationApproval | null {
  const id = pick(raw, "id", "approval_id", "_id");
  if (typeof id !== "string" && typeof id !== "number") return null;
  const pipelineRaw = pickStr(raw, "pipeline", "pipeline_id", "source", "job");
  return {
    id,
    kind: pickStr(raw, "kind", "type", "category", "action_type"),
    title_ar:
      pickStr(raw, "title_ar", "title", "summary_ar", "summary", "action_ar", "action") ??
      "طلب اعتماد",
    detail_ar: pickStr(raw, "detail_ar", "detail", "description_ar", "description", "reason_ar", "reason"),
    student_id: pickStr(raw, "student_id", "student"),
    pipeline: pipelineRaw ? canonicalPipelineId(pipelineRaw) : null,
    created_at: pickStr(raw, "created_at", "requested_at", "time", "timestamp"),
    requested_by: pickStr(raw, "requested_by", "created_by", "actor", "by"),
    status: pickStr(raw, "status", "state"),
  };
}

/* ---- Dashboard summary + tasks: tolerant read-side normalization.
   Counts may sit at the root or under summary/kpis/students/risk/tasks/
   reports/alerts wrappers, under several alias keys; unknown numeric
   counters are kept in extra_counts so nothing the backend sends is lost. ---- */
function deepPickNum(sources: RawObj[], ...keys: string[]): number | null {
  for (const src of sources) {
    const n = pickNum(src, ...keys);
    if (n !== null) return n;
  }
  return null;
}
function deepPickStr(sources: RawObj[], ...keys: string[]): string | null {
  for (const src of sources) {
    const s = pickStr(src, ...keys);
    if (s) return s;
  }
  return null;
}

function normalizeDashboardSummary(payload: unknown): DashboardSummary {
  const root = asObj(payload);
  const wrapped = asObj(pick(root, "summary", "data", "result", "dashboard"));
  const base = Object.keys(wrapped).length ? { ...wrapped, ...root } : root;
  const sub = (o: RawObj, ...keys: string[]) => asObj(pick(o, ...keys));
  const kpis = sub(base, "kpis", "summary_kpis", "students", "student_counts");
  const risk = sub(base, "risk", "risk_distribution", "risk_counts");
  const tasks = sub(base, "tasks", "task_counts", "kanban");
  const reports = sub(base, "reports", "report_counts");
  const alerts = sub(base, "alerts", "notifications", "alert_counts");
  const all = [base, kpis, risk];
  const pctOf = (count: number | null, total: number | null, pct: number | null) =>
    pct !== null ? Math.round(pct * 10) / 10
      : count !== null && total ? Math.round((count / total) * 1000) / 10 : null;

  const total = deepPickNum(all, "total_students", "students_total", "total", "count");
  const high = deepPickNum(all, "high_risk_count", "high_count", "high", "high_risk");
  const medium = deepPickNum(all, "medium_risk_count", "medium_count", "medium", "medium_risk");
  const low = deepPickNum(all, "low_risk_count", "low_count", "low", "low_risk");

  const classes: DashboardClassSlice[] = pickRows(base, "classes", "by_class", "class_breakdown", "per_class")
    .map((r) => ({
      class_name: pickStr(r, "class_name", "class", "name", "label_ar", "label") ?? "",
      total: pickNum(r, "total_students", "total", "count", "students"),
      high_risk: pickNum(r, "high_risk_count", "high_count", "high", "high_risk"),
      avg_risk_percent: pickPct(r, "avg_risk_percent", "avg_risk", "risk_percent", "average_risk_percent"),
    }))
    .filter((c) => c.class_name);

  const insights: DashboardInsight[] = pickRows(base, "insights", "smart_insights", "recommendations", "highlights")
    .map((r) => {
      const sev = (pickStr(r, "severity", "level", "priority") ?? "").toLowerCase();
      return {
        title_ar: pickStr(r, "title_ar", "title", "headline_ar", "headline", "message_ar", "message") ?? "",
        detail_ar: pickStr(r, "detail_ar", "detail", "description_ar", "description", "body_ar", "body"),
        severity: (["high", "critical", "urgent"].includes(sev) ? "high"
          : ["medium", "warning"].includes(sev) ? "medium"
          : sev === "low" ? "low" : "info") as DashboardInsight["severity"],
        tab: pickStr(r, "tab", "target_tab", "link_tab", "route"),
        student_id: pickStr(r, "student_id", "student"),
      };
    })
    .filter((i) => i.title_ar);

  const known = new Set([
    "total_students", "high_risk_count", "medium_risk_count", "low_risk_count",
    "high_risk_pct", "medium_risk_pct", "low_risk_pct", "avg_risk_percent",
    "avg_absences", "total", "count",
    "tasks_total", "tasks_open", "tasks_overdue", "tasks_due_today", "tasks_done",
    "reports_total", "alerts_total", "alerts_unread", "open", "overdue", "done",
    "due_today", "unread", "new_alerts", "total_tasks", "open_tasks",
    "overdue_tasks", "done_tasks", "total_reports", "total_alerts", "unread_alerts",
  ]);
  const extra_counts: Record<string, number> = {};
  for (const src of [base, kpis, tasks, reports, alerts]) {
    for (const [k, v] of Object.entries(src)) {
      const n = typeof v === "string" ? Number(v) : v;
      if (!known.has(k) && typeof n === "number" && Number.isFinite(n) && !(k in extra_counts))
        extra_counts[k] = n;
    }
  }

  return {
    generated_at: deepPickStr([base], "generated_at", "updated_at", "checked_at", "timestamp"),
    total_students: total,
    high_risk_count: high,
    medium_risk_count: medium,
    low_risk_count: low,
    high_risk_pct: pctOf(high, total, deepPickNum(all, "high_risk_pct", "high_pct", "high_percent")),
    medium_risk_pct: pctOf(medium, total, deepPickNum(all, "medium_risk_pct", "medium_pct", "medium_percent")),
    low_risk_pct: pctOf(low, total, deepPickNum(all, "low_risk_pct", "low_pct", "low_percent")),
    avg_risk_percent: (() => {
      const n = deepPickNum(all, "avg_risk_percent", "average_risk_percent", "avg_risk", "mean_risk_percent");
      return n === null ? null : Math.round((n > 0 && n <= 1 ? n * 100 : n) * 10) / 10;
    })(),
    avg_absences: deepPickNum(all, "avg_absences", "average_absences", "mean_absences"),
    tasks_total: deepPickNum([tasks, base], "tasks_total", "total_tasks", "total", "count"),
    tasks_open: deepPickNum([tasks, base], "tasks_open", "open_tasks", "open", "active", "pending"),
    tasks_overdue: deepPickNum([tasks, base], "tasks_overdue", "overdue_tasks", "overdue", "late"),
    tasks_due_today: deepPickNum([tasks, base], "tasks_due_today", "due_today", "today"),
    tasks_done: deepPickNum([tasks, base], "tasks_done", "done_tasks", "done", "completed"),
    reports_total: deepPickNum([reports, base], "reports_total", "total_reports", "total", "count"),
    reports_latest_month: deepPickStr([reports, base], "latest_month", "last_month", "month"),
    alerts_total: deepPickNum([alerts, base], "alerts_total", "total_alerts", "total", "count"),
    alerts_unread: deepPickNum([alerts, base], "alerts_unread", "unread_alerts", "unread", "new_alerts"),
    classes,
    insights,
    extra_counts,
  };
}

function normalizeTaskStatus(raw: unknown): BackendTaskStatus {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (["doing", "in_progress", "inprogress", "active", "started", "قيد التنفيذ"].includes(v)) return "doing";
  if (["waiting", "blocked", "on_hold", "paused", "بانتظار"].includes(v)) return "waiting";
  if (["done", "completed", "complete", "closed", "finished", "مكتملة"].includes(v)) return "done";
  return "new";
}
function normalizeTaskPriority(raw: unknown): BackendTaskPriority {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (["high", "urgent", "critical", "عالية"].includes(v)) return "high";
  if (["low", "منخفضة"].includes(v)) return "low";
  return "medium";
}
function normalizeBackendTask(raw: unknown): BackendTask | null {
  const o = asObj(raw);
  const inner = asObj(pick(o, "task", "data", "result"));
  const src = Object.keys(inner).length && !o.title ? inner : o;
  const id = pick(src, "id", "_id", "task_id");
  const title = pickStr(src, "title", "name", "action", "summary_ar", "summary");
  if ((typeof id !== "string" && typeof id !== "number") || !title) return null;
  const due = pickStr(src, "due_date", "due", "deadline", "scheduled_at", "due_at");
  return {
    id: String(id),
    title,
    description: pickStr(src, "description", "detail_ar", "detail", "notes", "note"),
    student_id: pickStr(src, "student_id", "student"),
    assignee: pickStr(src, "assignee", "assigned_to", "owner", "assignee_email", "assignee_name", "responsible"),
    assignee_role: pickStr(src, "assignee_role", "owner_role", "role", "assigned_role"),
    class_name: pickStr(src, "class_name", "class"),
    priority: normalizeTaskPriority(pick(src, "priority")),
    status: normalizeTaskStatus(pick(src, "status", "state", "column")),
    due_date: due ? due.slice(0, 10) : null,
    kind: pickStr(src, "kind", "type", "category"),
    created_at: pickStr(src, "created_at"),
    updated_at: pickStr(src, "updated_at"),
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

  /** Extract model fields from a result sheet (PDF/image). Multipart;
   *  auth + API-key headers come from withApiKey inside requestJSON, and
   *  Content-Type is left unset so the browser adds the boundary. The
   *  backend reads the file only — it is not stored, and no names are
   *  returned into the form (dropped in normalizeExtractResult). */
  async extractResult(
    file: File,
    horizon: HorizonType
  ): Promise<ExtractResultResponse> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("horizon", horizon);
    const payload = await requestJSON<unknown>("/api/v1/entry/extract-result", {
      method: "POST",
      body: formData,
    });
    return normalizeExtractResult(payload);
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


  /* ---- Student archive + notes (RBAC enforced server-side) ---- */
  async getStudentArchive(studentId: string): Promise<StudentArchive> {
    const payload = await requestJSON<unknown>(
      `/api/v1/students/${encodeURIComponent(studentId)}/archive`
    );
    return normalizeStudentArchive(payload, studentId);
  },

  async getReportsLibrary(): Promise<ReportLibraryResponse> {
    return requestJSON<ReportLibraryResponse>("/api/v1/reports/library");
  },

  async addStudentNote(studentId: string, text: string): Promise<StudentNote | null> {
    const payload = await requestJSON<unknown>(
      `/api/v1/students/${encodeURIComponent(studentId)}/notes`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      }
    );
    return normalizeNote(payload);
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

  /* ---- Automation center (admin/counselor). A 404 here means the
     backend build has not shipped the automation routes yet; the page
     degrades to a clear notice instead of breaking. ---- */
  async getAutomationStatus(): Promise<AutomationStatusResponse> {
    const payload = await requestJSON<unknown>("/api/v1/automation/status");
    return normalizeAutomationStatus(payload);
  },

  async runAutomationPipeline(pipeline: string): Promise<AutomationRunResponse> {
    const payload = await requestJSON<unknown>("/api/v1/automation/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pipeline }),
    });
    const root = asObj(payload);
    const wrapped = asObj(pick(root, "run", "data", "result"));
    const src = Object.keys(wrapped).length ? wrapped : root;
    const id = pick(src, "run_id", "id");
    return {
      pipeline: canonicalPipelineId(pickStr(src, "pipeline", "pipeline_id", "name") ?? pipeline),
      status: normalizeRunStatus(pick(src, "status", "state")),
      message_ar: pickStr(src, "message_ar", "message", "detail_ar", "detail"),
      run_id: typeof id === "string" || typeof id === "number" ? id : null,
    };
  },

  async listAutomationApprovals(): Promise<AutomationApproval[]> {
    const payload = await requestJSON<unknown>("/api/v1/automation/approvals");
    return automationRows(payload, "approvals", "pending", "items", "rows", "queue")
      .map(normalizeAutomationApproval)
      .filter((a): a is AutomationApproval => a !== null);
  },

  async decideAutomationApproval(
    id: string | number,
    approve: boolean
  ): Promise<AutomationDecideResponse> {
    const payload = await requestJSON<unknown>(
      `/api/v1/automation/approvals/${encodeURIComponent(String(id))}/decide`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approve }),
      }
    );
    const root = asObj(payload);
    const wrapped = asObj(pick(root, "approval", "data", "result"));
    const src = Object.keys(wrapped).length ? wrapped : root;
    return {
      id,
      approve,
      status: pickStr(src, "status", "state"),
      message_ar: pickStr(src, "message_ar", "message", "detail_ar", "detail"),
    };
  },
  /* ---- Dashboard summary (polled for the live overview) ---- */
  async getDashboardSummary(): Promise<DashboardSummary> {
    const payload = await requestJSON<unknown>("/api/v1/dashboard/summary");
    return normalizeDashboardSummary(payload);
  },

  /* ---- Tasks CRUD (kanban / calendar / profile). A 404 means the
     backend build has not shipped task routes yet; callers degrade to
     the local task store with a clear notice. ---- */
  async listTasks(params?: {
    student_id?: string;
    assignee?: string;
    status?: BackendTaskStatus;
  }): Promise<BackendTask[]> {
    const search = new URLSearchParams();
    if (params?.student_id) search.set("student_id", params.student_id);
    if (params?.assignee) search.set("assignee", params.assignee);
    if (params?.status) search.set("status", params.status);
    const qs = search.toString();
    const payload = await requestJSON<unknown>(`/api/v1/tasks${qs ? `?${qs}` : ""}`);
    return normalizeRows<unknown>(payload, "tasks")
      .map(normalizeBackendTask)
      .filter((t): t is BackendTask => t !== null);
  },

  async createTask(payload: TaskCreatePayload): Promise<BackendTask | null> {
    const res = await requestJSON<unknown>("/api/v1/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return normalizeBackendTask(res);
  },

  async updateTask(
    id: string,
    payload: TaskUpdatePayload
  ): Promise<BackendTask | null> {
    const res = await requestJSON<unknown>(
      `/api/v1/tasks/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return normalizeBackendTask(res);
  },

  async deleteTask(id: string): Promise<void> {
    await requestJSON<unknown>(`/api/v1/tasks/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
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
