/**
 * Arabic display layer.
 *
 * The API contract stays exactly as-is (English enum values, field names and
 * identifiers are never changed here). Everything in this module only maps a
 * value coming from the API / sheet / user data to the Arabic text an end
 * user should see. Unknown free-text that already contains Arabic is passed
 * through untouched; unknown English enum-like values fall back to a generic
 * Arabic label instead of leaking raw English into the UI.
 */
import type { RiskLevel, UserRole } from "../types/api";

const hasArabic = (s: string): boolean => /[\u0600-\u06FF]/.test(s);
const norm = (v: unknown): string =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

/* ------------------------------------------------------------------ risk */

const RISK_ALIASES: Record<string, RiskLevel> = {
  high: "High",
  higher: "High",
  elevated: "High",
  critical: "High",
  h: "High",
  عالية: "High",
  عالي: "High",
  مرتفعة: "High",
  مرتفع: "High",
  medium: "Medium",
  moderate: "Medium",
  med: "Medium",
  m: "Medium",
  متوسطة: "Medium",
  متوسط: "Medium",
  low: "Low",
  lower: "Low",
  l: "Low",
  منخفضة: "Low",
  منخفض: "Low",
};

/** Normalize any incoming risk value ("high", "HIGH", "عالية"…) to the
 *  canonical API value, or null when it cannot be recognized. */
export function normalizeRiskLevel(value: unknown): RiskLevel | null {
  if (value === "High" || value === "Medium" || value === "Low") return value;
  return RISK_ALIASES[norm(value)] ?? RISK_ALIASES[String(value ?? "").trim()] ?? null;
}

export const RISK_LABELS_AR: Record<RiskLevel, string> = {
  High: "عالية",
  Medium: "متوسطة",
  Low: "منخفضة",
};

/** "عالية" / "متوسطة" / "منخفضة" (optionally prefixed: "خطورة عالية"). */
export function riskLabelAr(value: unknown, withPrefix = false): string {
  const level = normalizeRiskLevel(value);
  if (!level) return withPrefix ? "خطورة غير محددة" : "غير محددة";
  return withPrefix ? `خطورة ${RISK_LABELS_AR[level]}` : RISK_LABELS_AR[level];
}

export function isRiskLevel(value: unknown, level: RiskLevel): boolean {
  return normalizeRiskLevel(value) === level;
}

/* ----------------------------------------------------------------- roles */

export const ROLE_LABELS_AR: Record<UserRole, string> = {
  admin: "إدارة المدرسة",
  teacher: "معلم",
  counselor: "مرشد طلابي",
  parent: "ولي أمر",
};

const ROLE_ALIASES: Record<string, string> = {
  administrator: "إدارة المدرسة",
  principal: "إدارة المدرسة",
  management: "إدارة المدرسة",
  counsellor: "مرشد طلابي",
  advisor: "مرشد طلابي",
  guardian: "ولي أمر",
  student: "طالب",
  staff: "موظف",
};

export function roleLabelAr(value: unknown): string {
  const key = norm(value);
  if (key in ROLE_LABELS_AR) return ROLE_LABELS_AR[key as UserRole];
  if (ROLE_ALIASES[key]) return ROLE_ALIASES[key];
  const raw = String(value ?? "").trim();
  return hasArabic(raw) ? raw : "مستخدم";
}

/* -------------------------------------------------------------- subjects */

const SUBJECTS_AR: Record<string, string> = {
  math: "الرياضيات",
  maths: "الرياضيات",
  mathematics: "الرياضيات",
  algebra: "الجبر",
  geometry: "الهندسة",
  calculus: "التفاضل والتكامل",
  statistics: "الإحصاء",
  arabic: "اللغة العربية",
  english: "اللغة الإنجليزية",
  portuguese: "اللغة البرتغالية",
  french: "اللغة الفرنسية",
  spanish: "اللغة الإسبانية",
  science: "العلوم",
  physics: "الفيزياء",
  chemistry: "الكيمياء",
  biology: "الأحياء",
  geology: "الجيولوجيا",
  earth_science: "علوم الأرض",
  computer: "الحاسب الآلي",
  computer_science: "علوم الحاسب",
  ict: "تقنية المعلومات",
  islamic_studies: "التربية الإسلامية",
  islamic: "التربية الإسلامية",
  quran: "القرآن الكريم",
  social_studies: "الدراسات الاجتماعية",
  history: "التاريخ",
  geography: "الجغرافيا",
  art: "التربية الفنية",
  physical_education: "التربية البدنية",
  pe: "التربية البدنية",
  music: "الموسيقى",
  economics: "الاقتصاد",
  business: "إدارة الأعمال",
  accounting: "المحاسبة",
  psychology: "علم النفس",
  sociology: "علم الاجتماع",
  philosophy: "الفلسفة",
  literature: "الأدب",
  grammar: "النحو",
  reading: "القراءة",
  writing: "الكتابة",
  health: "التربية الصحية",
  environment: "العلوم البيئية",
  technology: "التقنية",
  engineering: "الهندسة التطبيقية",
  robotics: "الروبوتات",
  programming: "البرمجة",
  civics: "التربية الوطنية",
  home_economics: "الاقتصاد المنزلي",
  agriculture: "الزراعة",
};

/** Display name for a subject. The stored/API value is never changed, so a
 *  subject recorded as "Math" in the sheet still round-trips as "Math". */
export function subjectLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  if (hasArabic(raw)) return raw;
  return SUBJECTS_AR[norm(raw)] ?? raw;
}

/* ---------------------------------------------------------------- classes */

const CLASS_LETTERS_AR: Record<string, string> = {
  a: "أ",
  b: "ب",
  c: "ج",
  d: "د",
  e: "هـ",
  f: "و",
  g: "ز",
  h: "ح",
};

/**
 * Display label for a class name: "Grade 5" → "الصف 5", "Class 5A" / "5-A" /
 * "5A" → "5/أ", "Section B" → "الشعبة ب". Arabic names and plain numbers pass
 * through; anything else is shown as recorded (it is the school's own name
 * for the class, and filtering keeps using the raw value).
 */
export function classLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  if (hasArabic(raw)) return raw;
  const grade = raw.match(/^(?:grade|gr\.?|year|class|صف)\s*[:#-]?\s*(\d{1,2})\s*[-/ ]?\s*([a-h])?$/i);
  if (grade) {
    const letter = grade[2] ? `/${CLASS_LETTERS_AR[grade[2].toLowerCase()]}` : "";
    return `الصف ${grade[1]}${letter}`;
  }
  const section = raw.match(/^(?:section|sec\.?|شعبة)\s*[:#-]?\s*([a-h]|\d{1,2})$/i);
  if (section) {
    const s = section[1].toLowerCase();
    return `الشعبة ${CLASS_LETTERS_AR[s] ?? section[1]}`;
  }
  const coded = raw.match(/^(\d{1,2})\s*[-/ ]\s*([a-h])$/i) ?? raw.match(/^(\d{1,2})([a-h])$/i);
  if (coded) return `${coded[1]}/${CLASS_LETTERS_AR[coded[2].toLowerCase()]}`;
  const letterOnly = raw.match(/^([a-h])$/i);
  if (letterOnly) return CLASS_LETTERS_AR[letterOnly[1].toLowerCase()];
  return raw;
}

/* ------------------------------------------------- statuses / modes / etc */

const STATUS_AR: Record<string, string> = {
  issued: "صادر ومعتمد",
  valid: "ساري",
  active: "ساري",
  approved: "معتمد",
  revoked: "ملغي",
  cancelled: "ملغي",
  canceled: "ملغي",
  superseded: "استُبدل بتقرير أحدث",
  expired: "منتهي",
  pending: "قيد الانتظار",
  pending_review: "بانتظار المراجعة",
  in_progress: "قيد التنفيذ",
  inprogress: "قيد التنفيذ",
  completed: "مكتمل",
  complete: "مكتمل",
  done: "مكتمل",
  finished: "مكتمل",
  draft: "مسودة",
  sent: "أُرسل",
  delivered: "تم التسليم",
  failed: "فشل",
  error: "خطأ",
  skipped: "تم التخطي",
  scheduled: "مجدول",
  needs_review: "تحتاج مراجعة",
  modified: "معدّلة",
  ok: "سليم",
  success: "ناجح",
  successful: "ناجح",
  unknown: "غير معروف",
};

export function statusLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  if (hasArabic(raw)) return raw;
  return STATUS_AR[norm(raw)] ?? "حالة غير معروفة";
}

const MODE_AR: Record<string, string> = {
  credentialed: "ربط حي باعتماد رسمي",
  apps_script: "ربط عبر برنامج وسيط في جدول البيانات",
  local_fallback: "البديل المحلي",
  ai_api: "ذكاء اصطناعي خارجي",
  manual: "إدخال يدوي",
  batch_upload: "رفع جماعي لملف",
  google_sheets: "جدول بيانات جوجل",
  sample: "العينة المرجعية",
  csv: "ملف جدولي (CSV)",
  xlsx: "ملف إكسل (XLSX)",
  excel: "ملف إكسل",
  both: "الصيغتان معًا",
  test: "وضع التجربة",
  live: "الوضع الفعلي",
};

export function modeLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  if (hasArabic(raw)) return raw;
  return MODE_AR[norm(raw)] ?? "وضع غير معروف";
}

const PROVIDER_AR: Record<string, string> = {
  local_fallback: "البديل المحلي",
  local: "البديل المحلي",
  openai: "OpenAI",
  gemini: "Gemini",
  google_gemini: "Gemini",
  anthropic: "Anthropic Claude",
  claude: "Anthropic Claude",
  openai_compatible: "مزود متوافق مع OpenAI",
};

export function providerLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  return PROVIDER_AR[norm(raw)] ?? raw;
}

const MODEL_AR: Record<string, string> = {
  "logistic regression": "الانحدار اللوجستي",
  "random forest": "الغابة العشوائية",
  "gradient boosting": "تعزيز التدرج",
  "histgradientboosting": "تعزيز التدرج",
  "decision tree": "شجرة القرار",
  "support vector machine": "آلة المتجهات الداعمة",
  svm: "آلة المتجهات الداعمة",
  "k-nearest neighbors": "أقرب الجيران",
  knn: "أقرب الجيران",
  "naive bayes": "نايف بايز",
  "neural network": "شبكة عصبية",
  mlp: "شبكة عصبية",
  "deterministic-grounded-v1": "النموذج المحلي الحتمي المؤصّل",
  xgboost: "تعزيز التدرج (XGBoost)",
  lightgbm: "تعزيز التدرج (LightGBM)",
};

/** ML model names in Arabic; vendor model ids (gemini-…, gpt-…, claude-…)
 *  are product identifiers and are shown as-is. */
export function modelLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  if (hasArabic(raw)) return raw;
  return MODEL_AR[raw.toLowerCase()] ?? raw;
}

export function horizonLabelAr(value: unknown): string {
  return norm(value) === "late" ? "التنبؤ المتأخر" : "التنبؤ المبكر";
}

export function confidenceLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  if (hasArabic(raw)) return raw;
  const level = normalizeRiskLevel(raw);
  return level ? RISK_LABELS_AR[level] : "غير محددة";
}

export function booleanLabelAr(value: unknown, yes = "نعم", no = "لا"): string {
  return value ? yes : no;
}

const ERROR_CATEGORY_AR: Record<string, string> = {
  quota: "تجاوز حصة الاستخدام",
  rate_limit: "تجاوز حد الطلبات",
  rate_limited: "تجاوز حد الطلبات",
  auth: "مشكلة في مفتاح الربط",
  authentication: "مشكلة في مفتاح الربط",
  unauthorized: "مفتاح ربط غير صالح",
  forbidden: "صلاحية مرفوضة",
  timeout: "انتهت مهلة الاتصال",
  network: "مشكلة اتصال بالشبكة",
  connection: "مشكلة اتصال بالشبكة",
  invalid: "طلب غير صالح",
  invalid_request: "طلب غير صالح",
  not_found: "النموذج غير موجود",
  server: "خطأ في خادم المزود",
  server_error: "خطأ في خادم المزود",
  unavailable: "الخدمة غير متاحة مؤقتًا",
  model_not_found: "النموذج غير موجود",
};

export function errorCategoryLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  if (hasArabic(raw)) return raw;
  return ERROR_CATEGORY_AR[norm(raw)] ?? "خطأ غير مصنّف";
}

/** Why a report fell back to the local generator, in Arabic. The backend
 *  sends an English diagnostic string; map the known shapes, never show it. */
export function fallbackReasonAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (hasArabic(raw)) return raw;
  const low = raw.toLowerCase();
  if (low.includes("local deterministic") || low.includes("selected"))
    return "اختير الوضع المحلي الحتمي المؤصّل.";
  if (low.includes("no api key") || low.includes("api key"))
    return "لم يُقدَّم مفتاح ربط للمزود الخارجي، فتم التحويل إلى البديل المحلي.";
  if (low.includes("quota") || low.includes("rate"))
    return "تجاوز المزود الخارجي حد الاستخدام، فتم التحويل إلى البديل المحلي.";
  if (low.includes("timeout") || low.includes("timed out"))
    return "انتهت مهلة الاتصال بالمزود الخارجي، فتم التحويل إلى البديل المحلي.";
  if (low.includes("network") || low.includes("connection"))
    return "تعذر الاتصال بالمزود الخارجي، فتم التحويل إلى البديل المحلي.";
  return "تعذر استخدام المزود الخارجي، فتم التحويل إلى البديل المحلي.";
}

/* ------------------------------------------------------------ dates/months */

export const MONTH_NAMES_AR = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

const MONTH_EN: Record<string, number> = {
  january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2, april: 3, apr: 3,
  may: 4, june: 5, jun: 5, july: 6, jul: 6, august: 7, aug: 7,
  september: 8, sep: 8, sept: 8, october: 9, oct: 9, november: 10, nov: 10,
  december: 11, dec: 11,
};

/** "2026-12" → "ديسمبر 2026"; "December 2026" → "ديسمبر 2026" (Western digits). */
export function monthLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  if (hasArabic(raw)) return raw;
  const iso = raw.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?/);
  if (iso) {
    const m = Number(iso[2]) - 1;
    if (m >= 0 && m < 12) return `${MONTH_NAMES_AR[m]} ${iso[1]}`;
  }
  const named = raw.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (named && MONTH_EN[named[1].toLowerCase()] !== undefined)
    return `${MONTH_NAMES_AR[MONTH_EN[named[1].toLowerCase()]]} ${named[2]}`;
  return raw;
}

/** Gregorian date with an Arabic month name and Western digits,
 *  e.g. "27 ديسمبر 2026". Built manually so no locale can switch the
 *  calendar (ar-SA defaults to Hijri in some browsers) or the digits. */
export function formatDateAr(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    const iso = String(value).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (iso) return `${Number(iso[3])} ${MONTH_NAMES_AR[Number(iso[2]) - 1]} ${iso[1]}`;
    return monthLabelAr(value);
  }
  return `${date.getDate()} ${MONTH_NAMES_AR[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateTimeAr(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return formatDateAr(value);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${formatDateAr(value)}، الساعة ${hh}:${mm}`;
}

/* ------------------------------------------- feature / driver display names */

const FEATURE_AR: Record<string, string> = {
  g1: "درجة الفترة الأولى",
  g2: "درجة الفترة الثانية",
  g3: "الدرجة النهائية",
  absences: "الغياب",
  failures: "مرات الرسوب السابقة",
  studytime: "وقت المذاكرة الأسبوعي",
  age: "العمر",
  sex: "الجنس",
  school: "المدرسة",
  address: "مكان السكن",
  famsize: "حجم الأسرة",
  pstatus: "حالة الوالدين",
  medu: "تعليم الأم",
  fedu: "تعليم الأب",
  mjob: "عمل الأم",
  fjob: "عمل الأب",
  reason: "سبب اختيار المدرسة",
  guardian: "الوصي",
  traveltime: "وقت التنقل",
  higher: "الرغبة في التعليم العالي",
  internet: "توفر الإنترنت",
  romantic: "علاقة عاطفية",
  famrel: "العلاقات الأسرية",
  freetime: "وقت الفراغ",
  goout: "الخروج مع الأصدقاء",
  dalc: "استهلاك الكحول أيام الأسبوع",
  walc: "استهلاك الكحول نهاية الأسبوع",
  health: "الحالة الصحية",
  activities: "أنشطة إضافية",
  nursery: "التحاق بالروضة",
  paid: "دروس مدفوعة",
  schoolsup: "دعم إضافي من المدرسة",
  famsup: "دعم أسري تعليمي",
  extra: "أنشطة إضافية مدفوعة",
  subject: "المادة",
};

export function featureLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  if (hasArabic(raw)) return raw;
  return FEATURE_AR[norm(raw)] ?? "عامل مؤثر";
}

const VALUE_AR: Record<string, string> = {
  yes: "نعم",
  no: "لا",
  f: "أنثى",
  m: "ذكر",
  u: "حضري",
  r: "ريفي",
  gt3: "أكبر من 3 أفراد",
  le3: "3 أفراد فأقل",
  t: "يعيشان معًا",
  a: "منفصلان",
  mother: "الأم",
  father: "الأب",
  other: "آخر",
  at_home: "عمل منزلي",
  health: "القطاع الصحي",
  services: "الخدمات",
  teacher: "التعليم",
  course: "جودة المنهج",
  home: "القرب من المنزل",
  reputation: "سمعة المدرسة",
  gp: "المدرسة الأولى",
  ms: "المدرسة الثانية",
  true: "نعم",
  false: "لا",
};

/** Display text for a categorical feature value (the API value is unchanged). */
export function valueLabelAr(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number" || typeof value === "boolean")
    return typeof value === "boolean" ? booleanLabelAr(value) : String(value);
  const raw = String(value).trim();
  if (hasArabic(raw)) return raw;
  return VALUE_AR[norm(raw)] ?? subjectLabelAr(raw);
}

const ATTRIBUTION_AR: Record<string, string> = {
  shap: "قيم شابلي",
  permutation: "أهمية التبديل",
  permutation_importance: "أهمية التبديل",
  coefficient: "معاملات النموذج",
  coefficients: "معاملات النموذج",
  log_odds: "لوغاريتم الأرجحية",
  "log-odds": "لوغاريتم الأرجحية",
  probability: "الاحتمال",
  local: "إسناد محلي",
};

export function attributionLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (hasArabic(raw)) return raw;
  const low = raw.toLowerCase();
  for (const [key, label] of Object.entries(ATTRIBUTION_AR)) {
    if (low.includes(key)) return label;
  }
  return "إسناد محلي للعوامل";
}

const STAGE_AR: Record<string, string> = {
  perception: "الإدراك",
  planning: "التخطيط",
  execution: "التنفيذ",
  learning_feedback: "التعلّم والتغذية الراجعة",
  learning: "التعلّم",
  feedback: "التغذية الراجعة",
};

export function stageLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (hasArabic(raw)) return raw;
  return STAGE_AR[norm(raw)] ?? "مرحلة";
}

/* ------------------------------------- raw data dumps (summary / Q&A data) */

const DATA_KEY_AR: Record<string, string> = {
  month: "الشهر",
  total: "الإجمالي",
  total_students: "إجمالي الطلاب",
  students: "الطلاب",
  processed: "تمت معالجتهم",
  generated: "تقارير مولّدة",
  reports_generated: "تقارير مولّدة",
  pdf_generated: "تقارير PDF مولّدة",
  sent: "رسائل مرسلة",
  emails_sent: "رسائل مرسلة",
  skipped: "تم تخطيهم",
  failed: "فشل",
  errors: "أخطاء",
  error: "خطأ",
  granted: "صلاحيات ممنوحة",
  access_granted: "صلاحيات ممنوحة",
  created: "أحداث منشأة",
  events_created: "أحداث متابعة منشأة",
  followups_created: "أحداث متابعة منشأة",
  remaining_quota: "الحصة المتبقية",
  test_mode: "وضع التجربة",
  status: "الحالة",
  mode: "الوضع",
  risk_level: "مستوى الخطورة",
  risk_percent: "نسبة الخطورة",
  high_risk_count: "خطورة عالية",
  medium_risk_count: "خطورة متوسطة",
  low_risk_count: "خطورة منخفضة",
  avg_risk_percent: "متوسط نسبة الخطورة",
  student_id: "معرّف الطالب",
  class_name: "الفصل",
  subject: "المادة",
  role: "الدور",
  count: "العدد",
  message_ar: "الرسالة",
  ai_used: "استُخدم الذكاء الاصطناعي",
  valid: "صالح",
  issued_at: "تاريخ الإصدار",
  rows_synced: "صفوف مُزامنة",
  rows_imported: "صفوف مستوردة",
  worksheet_name: "ورقة العمل",
  source_format: "صيغة المصدر",
  provider_used: "المزود المستخدم",
  model_used: "النموذج المستخدم",
  generation_mode: "طريقة التوليد",
  confidence: "الثقة",
  horizon: "أفق التنبؤ",
  limit: "الحد",
  offset: "الإزاحة",
  version: "الإصدار",
  name: "الاسم",
  email: "البريد الإلكتروني",
  average: "المتوسط",
  avg: "المتوسط",
  percentage: "النسبة المئوية",
  percent: "النسبة المئوية",
  decline: "التراجع",
  missing: "بيانات مفقودة",
  duplicates: "تكرارات",
  conflicts: "تعارضات",
  data: "البيانات",
  results: "النتائج",
  items: "العناصر",
  summary: "الملخص",
  details: "التفاصيل",
  counts: "الأعداد",
  reports: "التقارير",
  classes: "الفصول",
  class: "الفصل",
  grade: "الدرجة",
  grades: "الدرجات",
  absences: "الغياب",
  failures: "مرات الرسوب",
  average_risk: "متوسط الخطورة",
  top_students: "الطلاب الأعلى خطورة",
  decline_count: "عدد حالات التراجع",
  missing_fields: "حقول مفقودة",
  invalid_values: "قيم غير صالحة",
  total_records: "إجمالي السجلات",
  checked_at: "وقت الفحص",
  synced_at: "وقت المزامنة",
  created_at: "تاريخ الإنشاء",
  updated_at: "تاريخ التحديث",
};

export function dataKeyLabelAr(key: string): string {
  if (hasArabic(key)) return key;
  return DATA_KEY_AR[norm(key)] ?? key;
}

function localizeScalar(key: string, value: unknown): unknown {
  if (typeof value === "boolean") return booleanLabelAr(value);
  if (typeof value !== "string") return value;
  const k = norm(key);
  if (k === "risk_level") return riskLabelAr(value);
  if (k === "status") return statusLabelAr(value);
  if (k === "mode" || k === "generation_mode" || k === "source_format") return modeLabelAr(value);
  if (k === "role") return roleLabelAr(value);
  if (k === "subject") return subjectLabelAr(value);
  if (k === "class_name") return classLabelAr(value);
  if (k === "month") return monthLabelAr(value);
  if (k === "horizon") return horizonLabelAr(value);
  if (k === "provider_used") return providerLabelAr(value);
  if (k === "model_used") return modelLabelAr(value);
  if (k === "confidence") return confidenceLabelAr(value);
  if (k.endsWith("_at")) return formatDateTimeAr(value);
  return value;
}

/** Recursively translate keys and known enum values of a raw API payload so
 *  diagnostic dumps shown to the user read in Arabic. Identifiers (student
 *  ids, emails, worksheet names, model ids) are left exactly as recorded. */
export function localizeDataForDisplay(value: unknown, key = ""): unknown {
  if (Array.isArray(value)) return value.map((item) => localizeDataForDisplay(item, key));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[dataKeyLabelAr(k)] = localizeDataForDisplay(v, k);
    }
    return out;
  }
  return localizeScalar(key, value);
}

/** Display text for one scalar from a summary payload (Settings tiles). */
export function summaryValueAr(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  const localized = localizeScalar(key, value);
  return String(localized ?? "—");
}

/* ------------------------------------------------------------ audit log */

const AUDIT_ACTION_AR: Record<string, string> = {
  login: "تسجيل دخول",
  logout: "تسجيل خروج",
  request_code: "طلب رمز تحقق",
  verify_code: "تحقق من رمز الدخول",
  predict_single: "تنبؤ لطالب واحد",
  predict_batch: "تنبؤ جماعي",
  predict_upload: "تنبؤ من ملف مرفوع",
  explain: "تفسير تنبؤ",
  model_evaluation: "الاطلاع على تقييم النموذج",
  fairness: "فحص عدالة النموذج",
  intervention_impact: "قياس أثر التدخلات",
  research_export: "تصدير بيانات بحثية",
  export_research: "تصدير بيانات بحثية",
  report_generate: "توليد تقرير",
  monthly_run: "تشغيل الدورة الشهرية",
  send_monthly_emails: "إرسال التقارير الشهرية",
  sheets_import: "استيراد من جدول البيانات",
  sheets_export: "تصدير إلى جدول البيانات",
  sync_access: "مزامنة صلاحيات الوصول",
  intervention_create: "إضافة تدخل",
  subject_grade_create: "إضافة درجة مادة",
  audit_view: "الاطلاع على سجل التدقيق",
  settings_change: "تغيير إعدادات",
  role_change: "تغيير دور مستخدم",
};

/** Arabic label for an audit action code; unknown Arabic passes through,
 *  unknown codes fall back to a generic label (never raw English). */
export function auditActionLabelAr(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "إجراء غير مسمى";
  if (hasArabic(raw)) return raw;
  const key = norm(raw).replace(/\//g, "_");
  if (AUDIT_ACTION_AR[key]) return AUDIT_ACTION_AR[key];
  for (const [code, label] of Object.entries(AUDIT_ACTION_AR)) {
    if (key.includes(code)) return label;
  }
  return "إجراء مسجل";
}
