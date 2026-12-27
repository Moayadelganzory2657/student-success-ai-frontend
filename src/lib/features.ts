/**
 * Shared field definitions for the سند model inputs.
 *
 * The backend also serves feature metadata via GET /api/v1/presets
 * (feature_metadata); this static copy exists so the methodology page and
 * the what-if simulator render (and print) without a server round-trip.
 * Ranges follow the reference dataset (UCI Student Performance) coding.
 */

export interface FeatureDef {
  key: string;
  labelAr: string;
  groupAr: string;
  kindAr: string;
  rangeAr: string;
  noteAr: string;
  /** Numeric slider bounds when the field is simulatable. */
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number;
}

export const FEATURE_DEFS: FeatureDef[] = [
  { key: "G1", labelAr: "درجة الفترة الأولى", groupAr: "التحصيل", kindAr: "رقمي", rangeAr: "0–20", noteAr: "أقوى مؤشر مبكر؛ متاح في الأفقين.", min: 0, max: 20, step: 1, defaultValue: 10 },
  { key: "G2", labelAr: "درجة الفترة الثانية", groupAr: "التحصيل", kindAr: "رقمي", rangeAr: "0–20", noteAr: "يُستخدم في الأفق المتأخر فقط حتى لا يتسرب مستقبل الطالب إلى التنبؤ المبكر." },
  { key: "failures", labelAr: "مرات الرسوب السابقة", groupAr: "التحصيل", kindAr: "رقمي", rangeAr: "0–4", noteAr: "عدد مرات الرسوب في مواد سابقة (4 تعني أربع مرات فأكثر).", min: 0, max: 4, step: 1, defaultValue: 0 },
  { key: "absences", labelAr: "أيام الغياب", groupAr: "السلوك والانضباط", kindAr: "رقمي", rangeAr: "0–93", noteAr: "إجمالي أيام الغياب المسجلة.", min: 0, max: 60, step: 1, defaultValue: 4 },
  { key: "studytime", labelAr: "وقت المذاكرة الأسبوعي", groupAr: "السلوك والانضباط", kindAr: "ترتيبي", rangeAr: "1–4", noteAr: "1: أقل من ساعتين، 2: ساعتان إلى 5، 3: 5 إلى 10، 4: أكثر من 10 ساعات.", min: 1, max: 4, step: 1, defaultValue: 2 },
  { key: "goout", labelAr: "الخروج مع الأصدقاء", groupAr: "نمط الحياة", kindAr: "ترتيبي", rangeAr: "1–5", noteAr: "من 1 (نادرًا جدًا) إلى 5 (كثيرًا جدًا).", min: 1, max: 5, step: 1, defaultValue: 3 },
  { key: "health", labelAr: "الحالة الصحية", groupAr: "نمط الحياة", kindAr: "ترتيبي", rangeAr: "1–5", noteAr: "من 1 (ضعيفة جدًا) إلى 5 (ممتازة) كما يقيّمها الطالب.", min: 1, max: 5, step: 1, defaultValue: 3 },
  { key: "freetime", labelAr: "وقت الفراغ بعد المدرسة", groupAr: "نمط الحياة", kindAr: "ترتيبي", rangeAr: "1–5", noteAr: "من 1 (قليل جدًا) إلى 5 (كثير جدًا)." },
  { key: "famrel", labelAr: "جودة العلاقات الأسرية", groupAr: "الأسرة", kindAr: "ترتيبي", rangeAr: "1–5", noteAr: "من 1 (ضعيفة جدًا) إلى 5 (ممتازة)." },
  { key: "Medu", labelAr: "تعليم الأم", groupAr: "الأسرة", kindAr: "ترتيبي", rangeAr: "0–4", noteAr: "0: بلا تعليم، 4: تعليم عالٍ." },
  { key: "Fedu", labelAr: "تعليم الأب", groupAr: "الأسرة", kindAr: "ترتيبي", rangeAr: "0–4", noteAr: "0: بلا تعليم، 4: تعليم عالٍ." },
  { key: "famsup", labelAr: "دعم أسري تعليمي", groupAr: "الأسرة", kindAr: "ثنائي", rangeAr: "نعم/لا", noteAr: "هل تتلقى الأسرة/الطالب دعمًا تعليميًا من الأسرة؟" },
  { key: "schoolsup", labelAr: "دعم إضافي من المدرسة", groupAr: "الدعم المدرسي", kindAr: "ثنائي", rangeAr: "نعم/لا", noteAr: "حصص أو برامج دعم إضافية داخل المدرسة." },
  { key: "paid", labelAr: "دروس مدفوعة خارجية", groupAr: "الدعم المدرسي", kindAr: "ثنائي", rangeAr: "نعم/لا", noteAr: "دروس تقوية مدفوعة في المادة نفسها." },
  { key: "activities", labelAr: "أنشطة إضافية", groupAr: "الدعم المدرسي", kindAr: "ثنائي", rangeAr: "نعم/لا", noteAr: "مشاركة في أنشطة لامنهجية." },
  { key: "higher", labelAr: "الرغبة في التعليم العالي", groupAr: "الدافعية", kindAr: "ثنائي", rangeAr: "نعم/لا", noteAr: "طموح الطالب لاستكمال تعليم عالٍ." },
  { key: "internet", labelAr: "توفر الإنترنت في المنزل", groupAr: "البيئة", kindAr: "ثنائي", rangeAr: "نعم/لا", noteAr: "مؤشر وصول رقمي، لا يُستخدم للحكم على الطالب." },
  { key: "traveltime", labelAr: "وقت التنقل إلى المدرسة", groupAr: "البيئة", kindAr: "ترتيبي", rangeAr: "1–4", noteAr: "1: أقل من 15 دقيقة، 4: أكثر من ساعة." },
  { key: "age", labelAr: "العمر", groupAr: "البيانات الأساسية", kindAr: "رقمي", rangeAr: "15–22", noteAr: "بالسنوات." },
  { key: "sex", labelAr: "الجنس", groupAr: "البيانات الأساسية", kindAr: "فئوي", rangeAr: "ذكر/أنثى", noteAr: "يُراقب في فحص العدالة حتى لا يتحول إلى تمييز." },
];

/** Fields exposed as sliders in the what-if simulator, in display order. */
export const WHAT_IF_KEYS = ["absences", "studytime", "G1", "failures", "goout", "health"] as const;
export type WhatIfKey = (typeof WHAT_IF_KEYS)[number];

export const WHAT_IF_DEFS: FeatureDef[] = WHAT_IF_KEYS.map(
  (key) => FEATURE_DEFS.find((d) => d.key === key) as FeatureDef
);

/** Normalize a 0–1 fraction or an already-percent value to percent. */
export function toPercent(value: number | null | undefined): number | null {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  return Math.abs(value) <= 1 ? value * 100 : value;
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  const pct = toPercent(value);
  return pct === null ? "—" : `${pct.toFixed(digits)}%`;
}
