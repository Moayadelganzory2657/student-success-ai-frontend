import { useEffect, useMemo, useState } from "react";
import {
  FileSpreadsheet,
  PlusCircle,
  Sparkles,
  Upload,
  UserPlus,
  Wand2,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { DriverAttributionBars } from "../components/DriverAttributionBars";
import { GradeEntryPanel } from "../components/GradeEntryPanel";
import { RiskBadge } from "../components/RiskBadge";
import type {
  BatchPredictionResponse,
  CohortStudentItem,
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
  const [showFullForm, setShowFullForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [singleResult, setSingleResult] = useState<SinglePredictionResponse | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchPredictionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      .catch((err) => {
        setError(
          err instanceof APIClientError
            ? err.messageAr
            : "تعذر تحميل الحقول والقوالب الافتراضية."
        );
      });
  }, []);

  const orderedFeatures = useMemo(() => {
    if (!presetsData) return [];
    const list = Object.values(presetsData.feature_metadata);
    return list.filter((meta) => {
      if (activeHorizon === "early" && meta.feature === "G2") return false;
      return showFullForm ? true : meta.essential;
    });
  }, [presetsData, showFullForm, activeHorizon]);

  const applyPreset = (presetKey: string) => {
    const preset = presetsData?.presets[presetKey];
    if (!preset) return;
    const nextValues: Record<string, string | number> = { ...preset.payload };
    if (activeHorizon === "early") {
      delete nextValues.G2;
    }
    setFormValues(nextValues);
    setError(null);
  };

  const handleFieldChange = (meta: FeatureMeta, rawValue: string) => {
    if (meta.kind === "numeric") {
      const parsed = rawValue === "" ? "" : Number(rawValue);
      setFormValues((prev) => ({ ...prev, [meta.feature]: parsed }));
    } else {
      setFormValues((prev) => ({ ...prev, [meta.feature]: rawValue }));
    }
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Grade-entry range check: typed values can exceed the input min/max
    // attributes, so verify every numeric field (درجات الفترات من 0 إلى 20
    // ضمنها) against its metadata range before anything is submitted.
    for (const meta of orderedFeatures) {
      if (meta.kind !== "numeric") continue;
      const raw = formValues[meta.feature];
      if (raw === "" || raw === undefined) continue;
      const value = Number(raw);
      if (
        !Number.isFinite(value) ||
        (meta.min !== undefined && value < meta.min) ||
        (meta.max !== undefined && value > meta.max)
      ) {
        setError(
          `قيمة «${meta.label_ar}» (${String(raw)}) خارج النطاق المسموح` +
            (meta.min !== undefined && meta.max !== undefined
              ? ` (من ${meta.min} إلى ${meta.max}). صحّحها قبل التحليل.`
              : ". صحّحها قبل التحليل.")
        );
        return;
      }
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { ...formValues };
      if (activeHorizon === "early") {
        delete payload.G2;
      }
      delete payload.G3;
      const res = await apiClient.predictSingle(activeHorizon, payload);
      setSingleResult(res);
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
      if (activeHorizon === "early") {
        delete payload.G2;
      }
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

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-zinc-900">
              الإدخال السلس لبيانات الطالب والرفع الجماعي (ملفات CSV وإكسل)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              استخدم القوالب السريعة بضغطة واحدة أو أدخل المؤشرات الأساسية فقط؛ تُملأ
              بقية السمات بقيم الأساس المعيارية تلقائيًا دون أي تسرب من درجات الفترات
              اللاحقة.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFullForm((v) => !v)}
              className="rounded-xl border border-zinc-800 px-3 py-2 text-xs font-bold text-zinc-900 hover:bg-stone-50 transition"
            >
              {showFullForm
                ? "الوضع السريع (أهم المؤشرات)"
                : `الوضع المتقدم (${activeHorizon === "early" ? "32" : "33"} سمة)`}
            </button>
          </div>
        </div>

        {/* Presets */}
        {presetsData && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
            <span className="flex items-center gap-1 text-xs font-bold text-slate-700">
              <Wand2 className="h-4 w-4 text-emerald-800" />
              تعبئة تجريبية سريعة:
            </span>
            {Object.values(presetsData.presets).map((preset) => (
              <button
                key={preset.preset_id}
                type="button"
                onClick={() => applyPreset(preset.preset_id)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-emerald-800 hover:text-emerald-800 transition"
                title={preset.description_ar}
              >
                {preset.label_ar}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {/* Single Student Form */}
        <form onSubmit={handleSingleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                معرّف الطالب المجهّل الهوية
              </label>
              <input
                type="text"
                value={String(formValues.student_id ?? "MAN-1001")}
                onChange={(e) =>
                  setFormValues((prev) => ({ ...prev, student_id: e.target.value }))
                }
                placeholder="MAN-1001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm ltr-num focus:border-emerald-800 focus:outline-none"
              />
            </div>

            {orderedFeatures.map((meta) => {
              const val = formValues[meta.feature] ?? meta.default;
              return (
                <div key={meta.feature}>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {meta.label_ar}
                  </label>
                  {meta.kind === "categorical" ? (
                    <select
                      value={String(val)}
                      onChange={(e) => handleFieldChange(meta, e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-800 focus:outline-none"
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm ltr-num focus:border-emerald-800 focus:outline-none"
                    />
                  )}
                  {meta.help_ar && (
                    <p className="mt-0.5 text-[13px] text-slate-500">{meta.help_ar}</p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-emerald-900 disabled:opacity-60 transition"
            >
              <Sparkles className="h-4 w-4" />
              {submitting ? "جارٍ التقييم وبناء الخطة..." : "تحليل الطالب وبناء خطة التحسين"}
            </button>
          </div>
        </form>
      </div>

      {/* Instant Single Student Result */}
      {singleResult && (
        <div className="space-y-4 rounded-2xl border-2 border-emerald-200/80 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-emerald-800" />
                <h3 className="text-lg font-extrabold text-zinc-900">
                  نتيجة التقييم الفوري للطالب{" "}
                  <span className="ltr-num text-emerald-800">{singleResult.student_id}</span>
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                النموذج المستخدم: <strong>{modelLabelAr(singleResult.model_used)}</strong> | الأفق:{" "}
                {horizonLabelAr(singleResult.horizon)}
                {" — "}تمت إضافته تلقائياً إلى الدفعة النشطة للتقارير والمزامنة.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <RiskBadge level={singleResult.risk_level} percent={singleResult.risk_percent} />
              <button
                type="button"
                onClick={() => onOpenPlan(singleResult)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 transition"
              >
                <PlusCircle className="h-4 w-4" />
                فتح خطة التحسين المباشرة الكاملة
              </button>
            </div>
          </div>

          <p className="rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-800">
            {singleResult.improvement_plan.executive_summary_ar}
          </p>

          <DriverAttributionBars drivers={singleResult.top_drivers} />
        </div>
      )}

      {/* Verified subject-grade entry (تحقق مزدوج قبل الحفظ) */}
      <GradeEntryPanel defaultStudentId={String(formValues.student_id ?? "")} />

      {/* Batch CSV / Excel Upload */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-zinc-800" />
          <h3 className="text-base font-extrabold text-zinc-900">
            الرفع الجماعي لملفات الطلبة (ملفات CSV وإكسل)
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          يدعم فاصلَي الأعمدة <code className="ltr-num">,</code> و
          <code className="ltr-num">;</code> تلقائيًا، ويفحص أعمدة البيانات الشخصية
          والأعمدة المطلوبة لوضع {horizonLabelAr(activeHorizon)}.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs file:ml-3 file:rounded-md file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"
          />
          <button
            type="button"
            onClick={handleBatchUpload}
            disabled={uploading || !uploadFile}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-950 disabled:opacity-50 transition"
          >
            <Upload className="h-4 w-4" />
            {uploading ? "جارٍ تحليل الدفعة..." : "رفع وتحليل الملف"}
          </button>
        </div>

        {batchResult && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-3 text-xs">
                <div className="text-slate-500">إجمالي الصفوف</div>
                <div className="text-lg font-extrabold text-zinc-900 ltr-num">
                  {batchResult.summary_kpis.total_students}
                </div>
              </div>
              <div className="rounded-lg bg-rose-50 p-3 text-xs">
                <div className="text-rose-700">خطورة عالية</div>
                <div className="text-lg font-extrabold text-rose-800 ltr-num">
                  {batchResult.summary_kpis.high_risk_count}
                </div>
              </div>
              <div className="rounded-lg bg-amber-50 p-3 text-xs">
                <div className="text-amber-700">خطورة متوسطة</div>
                <div className="text-lg font-extrabold text-amber-800 ltr-num">
                  {batchResult.summary_kpis.medium_risk_count}
                </div>
              </div>
              <div className="rounded-lg bg-emerald-50 p-3 text-xs">
                <div className="text-emerald-700">خطورة منخفضة</div>
                <div className="text-lg font-extrabold text-emerald-800 ltr-num">
                  {batchResult.summary_kpis.low_risk_count}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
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
                          className="rounded-lg bg-emerald-800 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-900"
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
      </div>
    </div>
  );
}
