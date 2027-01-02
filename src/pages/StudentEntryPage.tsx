import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Loader2,
  PenLine,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  UserPlus,
  Wand2,
  X,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { DriverAttributionBars } from "../components/DriverAttributionBars";
import { GradeEntryPanel } from "../components/GradeEntryPanel";
import { RiskBadge } from "../components/RiskBadge";
import type {
  BatchPredictionResponse,
  CohortStudentItem,
  ExtractedField,
  ExtractedSubjectGrade,
  FeatureMeta,
  HorizonType,
  PresetsResponse,
  SinglePredictionResponse,
} from "../types/api";
import { horizonLabelAr, modelLabelAr, subjectLabelAr, valueLabelAr } from "../lib/arabic";

interface StudentEntryPageProps {
  activeHorizon: HorizonType;
  onSinglePredicted: (
    res: SinglePredictionResponse,
    rawPayload: Record<string, unknown>
  ) => void;
  onBatchPredicted: (
    res: BatchPredictionResponse,
    origin: "batch_upload"
  ) => void;
  onOpenPlan: (res: SinglePredictionResponse, rawPayload?: Record<string, unknown>) => void;
}

type ReviewSource = "extract" | "manual" | "preset";

const MAX_RESULT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const RESULT_FILE_ACCEPT = ".pdf,image/png,image/jpeg,image/webp";

/** Essential-field fallback so manual entry still works if /presets fails. */
const FALLBACK_ESSENTIAL: FeatureMeta[] = [
  { feature: "G1", label_en: "G1", label_ar: "درجة الفترة الأولى", kind: "numeric", category: "academic", min: 0, max: 20, default: 11, essential: true },
  { feature: "G2", label_en: "G2", label_ar: "درجة الفترة الثانية", kind: "numeric", category: "academic", min: 0, max: 20, default: 11, essential: true },
  { feature: "subject", label_en: "Subject", label_ar: "المادة", kind: "categorical", category: "academic", allowed_values: ["Math", "Portuguese"], default: "Math", essential: true },
  { feature: "absences", label_en: "Absences", label_ar: "أيام الغياب", kind: "numeric", category: "attendance", min: 0, max: 365, default: 4, essential: true },
  { feature: "failures", label_en: "Failures", label_ar: "مرات الرسوب السابقة", kind: "numeric", category: "academic", min: 0, max: 10, default: 0, essential: true },
  { feature: "studytime", label_en: "Study time", label_ar: "وقت المذاكرة الأسبوعي", kind: "numeric", category: "attendance", min: 1, max: 4, default: 2, essential: true },
  { feature: "schoolsup", label_en: "School support", label_ar: "دعم إضافي من المدرسة", kind: "categorical", category: "academic", allowed_values: ["no", "yes"], default: "no", essential: true },
  { feature: "famsup", label_en: "Family support", label_ar: "دعم أسري تعليمي", kind: "categorical", category: "family", allowed_values: ["no", "yes"], default: "yes", essential: true },
  { feature: "famrel", label_en: "Family relations", label_ar: "جودة العلاقات الأسرية", kind: "numeric", category: "family", min: 1, max: 5, default: 4, essential: true },
  { feature: "goout", label_en: "Going out", label_ar: "الخروج مع الأصدقاء", kind: "numeric", category: "lifestyle", min: 1, max: 5, default: 3, essential: true },
  { feature: "higher", label_en: "Higher education", label_ar: "الرغبة في التعليم العالي", kind: "categorical", category: "academic", allowed_values: ["no", "yes"], default: "yes", essential: true },
];

/** Map an extracted categorical value (Arabic or variant English) onto one
 *  of the model's allowed values; null when it cannot be recognized. */
function coerceCategorical(meta: FeatureMeta, raw: string | number): string | null {
  const allowed = meta.allowed_values ?? [];
  const text = String(raw).trim();
  if (allowed.includes(text)) return text;
  const lower = text.toLowerCase();
  const aliases: Record<string, string> = {
    mathematics: "Math", maths: "Math", رياضيات: "Math", الرياضيات: "Math",
    "اللغة البرتغالية": "Portuguese", برتغالية: "Portuguese", البرتغالية: "Portuguese",
    نعم: "yes", true: "yes", "1": "yes",
    لا: "no", false: "no", "0": "no",
    ذكر: "M", أنثى: "F", انثى: "F", male: "M", female: "F",
  };
  const mapped = aliases[lower] ?? aliases[text];
  if (mapped && allowed.includes(mapped)) return mapped;
  const ci = allowed.find((a) => a.toLowerCase() === lower);
  return ci ?? null;
}

function confidenceBadge(confidence: number | null) {
  if (confidence === null) {
    return { text: "مستخرج", cls: "bg-teal-50 text-teal-800 border-teal-200" };
  }
  if (confidence >= 80) {
    return { text: `ثقة ${confidence}%`, cls: "bg-emerald-50 text-emerald-800 border-emerald-200" };
  }
  if (confidence >= 50) {
    return { text: `ثقة ${confidence}% — راجعها`, cls: "bg-amber-50 text-amber-800 border-amber-300" };
  }
  return { text: `ثقة ${confidence}% — راجعها`, cls: "bg-rose-50 text-rose-800 border-rose-300" };
}

export function StudentEntryPage({
  activeHorizon,
  onSinglePredicted,
  onBatchPredicted,
  onOpenPlan,
}: StudentEntryPageProps) {
  const [presetsData, setPresetsData] = useState<PresetsResponse | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string | number>>({
    student_id: "MAN-1001",
  });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [reviewSource, setReviewSource] = useState<ReviewSource>("manual");
  const [extracted, setExtracted] = useState<Record<string, ExtractedField>>({});
  const [missing, setMissing] = useState<string[]>([]);
  const [edited, setEdited] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [subjectGrades, setSubjectGrades] = useState<ExtractedSubjectGrade[]>([]);

  const [resultFile, setResultFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [heroError, setHeroError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [singleResult, setSingleResult] = useState<SinglePredictionResponse | null>(null);
  const [mode, setMode] = useState<"single" | "batch" | "grade">("single");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchPredictionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    apiClient
      .getPresets()
      .then((data) => {
        setPresetsData(data);
        setFormValues((prev) => ({
          ...data.feature_defaults,
          student_id: prev.student_id || "MAN-1001",
        }));
      })
      .catch(() => {
        // Manual entry must not depend on /presets being reachable.
        const feature_metadata: Record<string, FeatureMeta> = {};
        const feature_defaults: Record<string, string | number> = {};
        for (const meta of FALLBACK_ESSENTIAL) {
          feature_metadata[meta.feature] = meta;
          feature_defaults[meta.feature] = meta.default;
        }
        setPresetsData({ presets: {}, feature_defaults, feature_metadata });
        setFormValues((prev) => ({
          ...feature_defaults,
          student_id: prev.student_id || "MAN-1001",
        }));
        setError("تعذر تحميل القوالب من الخادم — الحقول الأساسية متاحة للإدخال اليدوي.");
      });
  }, []);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    if (!confirmOpen) return;
    confirmButtonRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) setConfirmOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmOpen, submitting]);

  const allFeatures = useMemo(() => {
    if (!presetsData) return [];
    return Object.values(presetsData.feature_metadata).filter(
      (meta) => !(activeHorizon === "early" && meta.feature === "G2")
    );
  }, [presetsData, activeHorizon]);

  const essentialFeatures = useMemo(
    () => allFeatures.filter((meta) => meta.essential),
    [allFeatures]
  );
  const advancedFeatures = useMemo(
    () => allFeatures.filter((meta) => !meta.essential),
    [allFeatures]
  );

  const scrollToReview = () => {
    window.setTimeout(
      () => reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      60
    );
  };

  /* ---------------- result-sheet upload + extraction ---------------- */

  const pickResultFile = (file: File | null) => {
    setHeroError(null);
    if (!file) return;
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const isImage = /^image\/(png|jpe?g|webp)$/.test(file.type);
    if (!isPdf && !isImage) {
      setHeroError("الملف لازم يكون PDF أو صورة (PNG / JPG / WebP).");
      return;
    }
    if (file.size > MAX_RESULT_FILE_BYTES) {
      setHeroError("الملف أكبر من 10 ميجا — جرّب نسخة أصغر أو صورة أوضح بحجم أقل.");
      return;
    }
    setResultFile(file);
    setPreviewUrl(isImage ? URL.createObjectURL(file) : null);
  };

  const clearResultFile = () => {
    setResultFile(null);
    setPreviewUrl(null);
    setHeroError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleExtract = async () => {
    if (!resultFile || extracting) return;
    setExtracting(true);
    setHeroError(null);
    setError(null);
    try {
      const res = await apiClient.extractResult(resultFile, activeHorizon);
      const metadata = presetsData?.feature_metadata ?? {};
      const next: Record<string, string | number> = { ...formValues };
      const applied: Record<string, ExtractedField> = {};
      for (const [key, field] of Object.entries(res.fields)) {
        // Never auto-fill the anonymized ID (or anything name-like, already
        // dropped in the client) from the sheet itself.
        if (key === "student_id") continue;
        const meta = metadata[key];
        if (!meta) continue;
        if (activeHorizon === "early" && key === "G2") continue;
        if (meta.kind === "numeric") {
          const value = Number(field.value);
          if (!Number.isFinite(value)) continue;
          next[key] = value;
          applied[key] = { value, confidence: field.confidence };
        } else {
          const value = coerceCategorical(meta, field.value);
          if (value === null) continue;
          next[key] = value;
          applied[key] = { value, confidence: field.confidence };
        }
      }
      const missingEssential = essentialFeatures
        .map((meta) => meta.feature)
        .filter((key) => !(key in applied));
      setFormValues(next);
      setExtracted(applied);
      setMissing(missingEssential);
      setEdited([]);
      setSubjectGrades(res.subjectGrades);
      setWarnings(
        Object.keys(applied).length === 0
          ? [
              "لم نتعرف على حقول من هذا الملف — املأ الحقول المظللة يدويًا أو جرّب صورة أوضح.",
              ...res.warnings,
            ]
          : res.warnings
      );
      setReviewSource("extract");
      setShowReview(true);
      scrollToReview();
    } catch (err) {
      setHeroError(
        err instanceof APIClientError
          ? err.messageAr
          : "تعذر قراءة ملف النتيجة. جرّب مرة أخرى أو أدخل البيانات يدويًا."
      );
    } finally {
      setExtracting(false);
    }
  };

  /* ---------------- manual / presets ---------------- */

  const openManual = () => {
    if (reviewSource !== "extract") {
      setReviewSource("manual");
      setExtracted({});
      setMissing([]);
      setWarnings([]);
      setSubjectGrades([]);
    }
    setShowReview(true);
    scrollToReview();
  };

  const applyPreset = (presetKey: string) => {
    const preset = presetsData?.presets[presetKey];
    if (!preset) return;
    const nextValues: Record<string, string | number> = { ...preset.payload };
    if (activeHorizon === "early") delete nextValues.G2;
    setFormValues(nextValues);
    setExtracted({});
    setMissing([]);
    setEdited([]);
    setWarnings([]);
    setSubjectGrades([]);
    setError(null);
    setReviewSource("preset");
    setShowReview(true);
    scrollToReview();
  };

  const handleFieldChange = (meta: FeatureMeta, rawValue: string) => {
    setFormValues((prev) => ({
      ...prev,
      [meta.feature]:
        meta.kind === "numeric"
          ? rawValue === ""
            ? ""
            : Number(rawValue)
          : rawValue,
    }));
    setEdited((prev) =>
      prev.includes(meta.feature) ? prev : [...prev, meta.feature]
    );
    setMissing((prev) => prev.filter((key) => key !== meta.feature));
  };

  /* ---------------- confirm → predict/save ---------------- */

  const validateForm = (): string | null => {
    if (!String(formValues.student_id ?? "").trim()) {
      return "أدخل معرّف الطالب المجهّل الهوية أولاً.";
    }
    for (const meta of essentialFeatures) {
      const raw = formValues[meta.feature];
      if (raw === "" || raw === undefined) {
        return `حقل «${meta.label_ar}» ناقص — املأه قبل التأكيد.`;
      }
    }
    for (const meta of allFeatures) {
      if (meta.kind !== "numeric") continue;
      const raw = formValues[meta.feature];
      if (raw === "" || raw === undefined) continue;
      const value = Number(raw);
      if (
        !Number.isFinite(value) ||
        (meta.min !== undefined && value < meta.min) ||
        (meta.max !== undefined && value > meta.max)
      ) {
        return (
          `قيمة «${meta.label_ar}» (${String(raw)}) خارج النطاق المسموح` +
          (meta.min !== undefined && meta.max !== undefined
            ? ` (من ${meta.min} إلى ${meta.max}). صحّحها قبل التحليل.`
            : ". صحّحها قبل التحليل.")
        );
      }
    }
    return null;
  };

  const openConfirm = () => {
    const problem = validateForm();
    if (problem) {
      setError(problem);
      scrollToReview();
      return;
    }
    setError(null);
    setConfirmOpen(true);
  };

  const handleConfirmPredict = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { ...formValues };
      if (activeHorizon === "early") delete payload.G2;
      delete payload.G3;
      const res = await apiClient.predictSingle(activeHorizon, payload);
      setSingleResult(res);
      setConfirmOpen(false);
      onSinglePredicted(res, payload);
    } catch (err) {
      setError(
        err instanceof APIClientError
          ? err.messageAr
          : "حدث خطأ أثناء تقييم الطالب."
      );
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------------- batch (collapsed, unchanged flow) ---------------- */

  const handleBatchUpload = async () => {
    if (!uploadFile) {
      setError("يرجى اختيار ملف جدولي (CSV) أو ملف إكسل (.xlsx) أولاً.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const res = await apiClient.uploadBatchFile(uploadFile, activeHorizon);
      setBatchResult(res);
      onBatchPredicted(res, "batch_upload");
    } catch (err) {
      setError(
        err instanceof APIClientError
          ? err.messageAr
          : "تعذر معالجة الملف المرفوع."
      );
    } finally {
      setUploading(false);
    }
  };

  const openBatchStudentPlan = async (row: CohortStudentItem | BatchPredictionResponse["results"][number]) => {
    setError(null);
    try {
      const payload: Record<string, unknown> =
        row.features && Object.keys(row.features).length > 0
          ? { student_id: row.student_id, ...row.features }
          : {
              student_id: row.student_id,
              subject: row.subject || "Math",
              G1: row.G1 ?? 10,
              absences: row.absences ?? 4,
              failures: row.failures ?? 0,
              studytime: row.studytime ?? 2,
              ...(activeHorizon === "late" && row.G2 !== null ? { G2: row.G2 } : {}),
            };
      if (activeHorizon === "early") delete payload.G2;
      delete payload.G3;

      const existingPlan = batchResult?.priority_plans.find(
        (p) => p.student_id === row.student_id
      );
      if (existingPlan) {
        const synthesized: SinglePredictionResponse = {
          student_id: row.student_id,
          horizon: activeHorizon,
          model_used: batchResult?.model_used ?? (activeHorizon === "early" ? "Logistic Regression" : "Random Forest"),
          risk_probability: row.risk_probability,
          risk_percent: row.risk_percent,
          risk_level: row.risk_level,
          top_drivers: row.top_drivers,
          improvement_plan: existingPlan,
          recommendations: [
            ...existingPlan.social_work_interventions,
            ...existingPlan.behavioral_psychology_interventions,
          ],
        };
        onOpenPlan(synthesized, payload);
        return;
      }

      const res = await apiClient.predictSingle(activeHorizon, payload);
      onOpenPlan(res, payload);
    } catch (err) {
      setError(err instanceof APIClientError ? err.messageAr : "تعذر فتح خطة الطالب.");
    }
  };

  /* ---------------- field rendering ---------------- */

  const fieldBadge = (meta: FeatureMeta) => {
    if (missing.includes(meta.feature)) {
      return (
        <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
          ناقص — قيمة افتراضية
        </span>
      );
    }
    const field = extracted[meta.feature];
    if (field && !edited.includes(meta.feature)) {
      const badge = confidenceBadge(field.confidence);
      return (
        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>
          <span className="ltr-num">{badge.text}</span>
        </span>
      );
    }
    if (field && edited.includes(meta.feature)) {
      return (
        <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
          عدّلتها
        </span>
      );
    }
    return null;
  };

  const renderField = (meta: FeatureMeta) => {
    const val = formValues[meta.feature] ?? meta.default;
    const isMissing = missing.includes(meta.feature);
    const field = extracted[meta.feature];
    const lowConfidence =
      !!field &&
      field.confidence !== null &&
      field.confidence < 50 &&
      !edited.includes(meta.feature);
    const inputCls =
      "w-full rounded-xl border px-3 py-2.5 text-base focus:outline-none focus:ring-2 " +
      (isMissing
        ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200 focus:ring-amber-300"
        : lowConfidence
          ? "border-rose-300 bg-rose-50 focus:ring-rose-200"
          : "border-slate-300 bg-white focus:border-emerald-800 focus:ring-emerald-100");
    return (
      <div key={meta.feature}>
        <label className="mb-1 flex flex-wrap items-center gap-2 text-sm font-bold text-slate-800">
          {meta.label_ar}
          {fieldBadge(meta)}
        </label>
        {meta.kind === "categorical" ? (
          <select
            value={String(val)}
            onChange={(e) => handleFieldChange(meta, e.target.value)}
            className={inputCls}
            aria-label={meta.label_ar}
          >
            {(meta.allowed_values ?? []).map((opt) => (
              <option key={opt} value={opt}>
                {valueLabelAr(opt)}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="number"
            min={meta.min}
            max={meta.max}
            value={val === "" ? "" : Number(val)}
            onChange={(e) => handleFieldChange(meta, e.target.value)}
            className={`${inputCls} ltr-num`}
            aria-label={meta.label_ar}
          />
        )}
      </div>
    );
  };

  const extractedCount = Object.keys(extracted).length;
  const lowConfidenceLabels = essentialFeatures
    .filter((meta) => {
      const f = extracted[meta.feature];
      return f && f.confidence !== null && f.confidence < 50 && !edited.includes(meta.feature);
    })
    .map((meta) => meta.label_ar);
  const missingLabels = essentialFeatures
    .filter((meta) => missing.includes(meta.feature))
    .map((meta) => meta.label_ar);

  const reviewTitle =
    reviewSource === "extract"
      ? "راجع البيانات — عدّل أي قيمة ثم أكّد"
      : reviewSource === "preset"
        ? "بيانات تجريبية — عدّلها ثم أكّد"
        : "بيانات الطالب";

  return (
    <div className="space-y-6">
      {/* One entry route at a time */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="طريقة الإدخال">
        {([
          { id: "single", label: "طالب واحد" },
          { id: "batch", label: "رفع جماعي CSV / Excel" },
          { id: "grade", label: "درجة مادة" },
        ] as const).map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={mode === t.id}
            onClick={() => setMode(t.id)}
            className={`min-h-[48px] rounded-xl px-5 text-sm font-extrabold transition ${mode === t.id ? "bg-zinc-900 text-white" : "border border-slate-300 bg-white text-slate-700 hover:border-emerald-700"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      {mode === "single" && (
        <>
      {/* ---------- Hero: upload a result sheet ---------- */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="p-6 sm:p-8">
          <div>
            <h2 className="text-2xl font-extrabold text-zinc-900 sm:text-3xl">
              ارفع نتيجة الطالب
            </h2>
            <p className="mt-2 text-base text-slate-600">
              PDF أو صورة — ونملأ الحقول تلقائيًا، وانت تراجع وتؤكد.
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-teal-800">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              بدون أسماء — الملف لا يُحفظ، يُقرأ فقط لملء الحقول.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept={RESULT_FILE_ACCEPT}
              className="hidden"
              onChange={(e) => pickResultFile(e.target.files?.[0] ?? null)}
            />
            <div
              role="button"
              tabIndex={0}
              aria-label="اختيار ملف نتيجة الطالب، PDF أو صورة"
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pickResultFile(e.dataTransfer.files?.[0] ?? null);
              }}
              className={`mt-5 cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
                dragging
                  ? "border-teal-500 bg-teal-50 scale-[1.01]"
                  : "border-slate-300 bg-slate-50 hover:border-teal-500 hover:bg-teal-50/60"
              }`}
            >
              <Upload className="mx-auto h-10 w-10 text-teal-700" />
              <p className="mt-2 text-lg font-extrabold text-zinc-900">
                اسحب ملف النتيجة هنا
              </p>
              <p className="text-sm text-slate-600">أو اضغط للاختيار — PDF أو صورة</p>
            </div>

            {heroError && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">
                {heroError}
              </div>
            )}

            {resultFile && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="معاينة صورة النتيجة المرفوعة"
                      className="h-20 w-16 shrink-0 rounded-lg border border-slate-300 object-cover"
                    />
                  ) : (
                    <span className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white">
                      <FileText className="h-8 w-8 text-rose-600" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-zinc-900" dir="auto">
                      {resultFile.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      <span className="ltr-num">
                        {(resultFile.size / 1024 / 1024).toFixed(2)} MB
                      </span>
                      {" — "}
                      {previewUrl ? "صورة" : "PDF"}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleExtract}
                    disabled={extracting}
                    className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-800 px-6 text-lg font-extrabold text-white shadow hover:bg-emerald-900 disabled:opacity-60 sm:flex-none sm:px-10"
                  >
                    {extracting ? (
                      <Loader2 className="h-5 w-5 motion-safe:animate-spin" />
                    ) : (
                      <Sparkles className="h-5 w-5" />
                    )}
                    {extracting ? "جارٍ قراءة النتيجة..." : "استخراج البيانات"}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={extracting}
                    className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 text-base font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                  >
                    <RefreshCw className="h-4 w-4" />
                    تغيير
                  </button>
                  <button
                    type="button"
                    onClick={clearResultFile}
                    disabled={extracting}
                    aria-label="حذف الملف المختار"
                    className="inline-flex min-h-[56px] items-center rounded-2xl border border-slate-300 bg-white px-4 text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Secondary routes: manual / batch / presets — small */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-6 py-4 sm:px-8">
          <button
            type="button"
            onClick={openManual}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            <PenLine className="h-4 w-4" />
            إدخال يدوي
          </button>
          {presetsData && Object.keys(presetsData.presets).length > 0 && (
            <span className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <Wand2 className="h-3.5 w-3.5" />
              تجريبي:
              {Object.values(presetsData.presets).map((preset) => (
                <button
                  key={preset.preset_id}
                  type="button"
                  onClick={() => applyPreset(preset.preset_id)}
                  title={preset.description_ar}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-800"
                >
                  {preset.label_ar}
                </button>
              ))}
            </span>
          )}
        </div>
      </section>

      {/* ---------- Review: editable essential fields ---------- */}
      {showReview && (
        <section
          ref={reviewRef}
          className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <h3 className="text-xl font-extrabold text-zinc-900">{reviewTitle}</h3>
          {reviewSource === "extract" && (
            <p className="mt-1 text-sm text-slate-600">
              تم ملء <span className="ltr-num font-bold">{extractedCount}</span> حقل من
              الملف — شارة الثقة بجانب كل حقل.
            </p>
          )}

          {missing.length > 0 && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <span className="ltr-num">{missing.length}</span> حقول ناقصة مظللة
                بالأصفر ({missingLabels.join("، ")}) — أكملها أو أكّد قيمتها الافتراضية
                بتعديلها.
              </span>
            </div>
          )}
          {warnings.length > 0 && (
            <div className="mt-3 space-y-1 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-sm text-amber-900">
              {warnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          )}
          {subjectGrades.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm text-slate-700">
              <span className="font-bold">درجات مواد مقروءة:</span>
              {subjectGrades.map((g, i) => (
                <span
                  key={`${g.subject}-${i}`}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold"
                >
                  {subjectLabelAr(g.subject)}: <span className="ltr-num">{g.grade}</span>
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-bold text-slate-800">
                معرّف الطالب المجهّل الهوية
              </label>
              <input
                type="text"
                value={String(formValues.student_id ?? "MAN-1001")}
                onChange={(e) =>
                  setFormValues((prev) => ({ ...prev, student_id: e.target.value }))
                }
                placeholder="MAN-1001"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base ltr-num focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </div>
            {essentialFeatures.map(renderField)}
          </div>

          {advancedFeatures.length > 0 && (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                aria-expanded={showAdvanced}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                كل الحقول (<span className="ltr-num">{allFeatures.length}</span>)
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
                />
              </button>
              {showAdvanced && (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {advancedFeatures.map(renderField)}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={openConfirm}
            className="mt-6 inline-flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-800 px-8 text-lg font-extrabold text-white shadow hover:bg-emerald-900 sm:w-auto sm:px-12"
          >
            <CheckCircle2 className="h-6 w-6" />
            مراجعة وتأكيد
          </button>
        </section>
      )}

      {/* ---------- Instant single-student result ---------- */}
      {singleResult && (
        <div className="space-y-4 rounded-3xl border-2 border-emerald-200/80 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-emerald-800" />
                <h3 className="text-lg font-extrabold text-zinc-900">
                  نتيجة التقييم للطالب{" "}
                  <span className="ltr-num text-emerald-800">{singleResult.student_id}</span>
                </h3>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                النموذج: <strong>{modelLabelAr(singleResult.model_used)}</strong> | الأفق:{" "}
                {horizonLabelAr(singleResult.horizon)} — أُضيف إلى الدفعة النشطة.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <RiskBadge level={singleResult.risk_level} percent={singleResult.risk_percent} />
              <button
                type="button"
                onClick={() => onOpenPlan(singleResult)}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-bold text-white hover:bg-emerald-900"
              >
                <PlusCircle className="h-4 w-4" />
                فتح خطة التحسين
              </button>
            </div>
          </div>
          <p className="rounded-xl bg-slate-50 p-3 text-base leading-relaxed text-slate-800">
            {singleResult.improvement_plan.executive_summary_ar}
          </p>
          <DriverAttributionBars drivers={singleResult.top_drivers} />
        </div>
      )}

        </>
      )}

      {mode === "batch" && (
        <>
      {/* ---------- Batch CSV / Excel (collapsed) ---------- */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-zinc-800" />
            <h3 className="text-lg font-extrabold text-zinc-900">
              الرفع الجماعي (CSV / Excel)
            </h3>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            لوضع {horizonLabelAr(activeHorizon)} — يُفحص الملف من أعمدة البيانات
            الشخصية والأعمدة المطلوبة.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm file:ml-3 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-white"
            />
            <button
              type="button"
              onClick={handleBatchUpload}
              disabled={uploading || !uploadFile}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-zinc-900 px-6 text-base font-extrabold text-white hover:bg-zinc-950 disabled:opacity-50"
            >
              <Upload className="h-5 w-5" />
              {uploading ? "جارٍ تحليل الدفعة..." : "رفع وتحليل الملف"}
            </button>
          </div>

          {batchResult && (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-3 text-sm">
                  <div className="text-slate-500">إجمالي الصفوف</div>
                  <div className="text-xl font-extrabold text-zinc-900 ltr-num">
                    {batchResult.summary_kpis.total_students}
                  </div>
                </div>
                <div className="rounded-xl bg-rose-50 p-3 text-sm">
                  <div className="text-rose-700">خطورة عالية</div>
                  <div className="text-xl font-extrabold text-rose-800 ltr-num">
                    {batchResult.summary_kpis.high_risk_count}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50 p-3 text-sm">
                  <div className="text-amber-700">خطورة متوسطة</div>
                  <div className="text-xl font-extrabold text-amber-800 ltr-num">
                    {batchResult.summary_kpis.medium_risk_count}
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3 text-sm">
                  <div className="text-emerald-700">خطورة منخفضة</div>
                  <div className="text-xl font-extrabold text-emerald-800 ltr-num">
                    {batchResult.summary_kpis.low_risk_count}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="px-3 py-2">المعرّف</th>
                      <th className="px-3 py-2">المادة</th>
                      <th className="px-3 py-2">درجة الفترة الأولى</th>
                      <th className="px-3 py-2">الخطورة</th>
                      <th className="px-3 py-2">الخطوة المقترحة</th>
                      <th className="px-3 py-2">الخطة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchResult.results.slice(0, 20).map((r) => (
                      <tr key={`${r.student_id}-${r.subject}`} className="border-b border-slate-100">
                        <td className="px-3 py-2 font-bold ltr-num">{r.student_id}</td>
                        <td className="px-3 py-2">{subjectLabelAr(r.subject)}</td>
                        <td className="px-3 py-2 ltr-num">{r.G1 ?? "—"}</td>
                        <td className="px-3 py-2">
                          <RiskBadge level={r.risk_level} percent={r.risk_percent} />
                        </td>
                        <td className="px-3 py-2 max-w-sm truncate">{r.suggested_next_step}</td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => openBatchStudentPlan(r)}
                            className="rounded-lg bg-emerald-800 px-3 py-1.5 text-sm font-bold text-white hover:bg-emerald-900"
                          >
                            عرض الخطة
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
        </>
      )}

      {mode === "grade" && (
        <>
      <section className="rounded-3xl border border-slate-200 bg-white p-2 shadow-sm">
        <h3 className="px-4 pt-3 text-lg font-extrabold text-zinc-900">إدخال درجة مادة (تحقق مزدوج قبل الحفظ)</h3>
        <GradeEntryPanel defaultStudentId={String(formValues.student_id ?? "")} />
      </section>

        </>
      )}

      {/* ---------- Confirm summary modal ---------- */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 p-0 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد بيانات الطالب قبل التحليل والحفظ"
          onClick={() => {
            if (!submitting) setConfirmOpen(false);
          }}
        >
          <div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-extrabold text-zinc-900">تأكيد قبل التحليل</h3>
                <p className="mt-1 text-sm text-slate-600">
                  الطالب{" "}
                  <span className="ltr-num font-bold">
                    {String(formValues.student_id ?? "")}
                  </span>{" "}
                  — {horizonLabelAr(activeHorizon)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                aria-label="إغلاق التأكيد"
                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {(missing.length > 0 || lowConfidenceLabels.length > 0) && (
              <div className="mt-4 space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                {missing.length > 0 && (
                  <p>
                    حقول ناقصة ستُحفظ بقيمتها الافتراضية: {missingLabels.join("، ")}
                  </p>
                )}
                {lowConfidenceLabels.length > 0 && (
                  <p>حقول منخفضة الثقة راجعها جيدًا: {lowConfidenceLabels.join("، ")}</p>
                )}
              </div>
            )}
            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">
                {error}
              </div>
            )}

            <dl className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200">
              {essentialFeatures.map((meta) => {
                const val = formValues[meta.feature] ?? meta.default;
                return (
                  <div
                    key={meta.feature}
                    className={`flex items-center justify-between gap-3 px-4 py-2.5 ${
                      missing.includes(meta.feature) ? "bg-amber-50" : ""
                    }`}
                  >
                    <dt className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
                      {meta.label_ar}
                      {fieldBadge(meta)}
                    </dt>
                    <dd className="text-base font-extrabold text-zinc-900">
                      {meta.kind === "categorical" ? (
                        valueLabelAr(String(val))
                      ) : (
                        <span className="ltr-num">{String(val)}</span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-teal-800">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              بدون أسماء — ملف النتيجة لا يُحفظ.
            </p>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button
                ref={confirmButtonRef}
                type="button"
                onClick={handleConfirmPredict}
                disabled={submitting}
                className="inline-flex min-h-[60px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-800 px-6 text-lg font-extrabold text-white shadow hover:bg-emerald-900 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 motion-safe:animate-spin" />
                ) : (
                  <CheckCircle2 className="h-6 w-6" />
                )}
                {submitting ? "جارٍ التحليل والحفظ..." : "تأكيد التحليل والحفظ"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                className="inline-flex min-h-[60px] items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 text-base font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                رجوع للتعديل
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
