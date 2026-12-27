import { useState } from "react";
import {
  Bot,
  Download,
  FileText,
  KeyRound,
  Lock,
  Printer,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { APIClientError, apiClient, downloadTextFile } from "../api/client";
import { ExecutiveTiles, StatusPill, averagePct } from "../components/widgets";
import type {
  AIProviderType,
  AudienceType,
  CohortStudentItem,
  HorizonType,
  LanguageType,
  ReportGenerationResponse,
  SinglePredictionResponse,
} from "../types/api";
import { fallbackReasonAr, isRiskLevel, modeLabelAr, modelLabelAr, providerLabelAr } from "../lib/arabic";

interface ReportsPageProps {
  activeHorizon: HorizonType;
  activePrediction: SinglePredictionResponse | null;
  activeRawPayload: Record<string, unknown> | null;
  cohortStudents: CohortStudentItem[];
  /** Counselor is read-only: report generation buttons are hidden. */
  canWrite?: boolean;
}

const DEFAULT_MODELS: Record<AIProviderType, string> = {
  local_fallback: "deterministic-grounded-v1",
  openai: "gpt-4o-mini",
  gemini: "gemini-2.5-flash",
  anthropic: "claude-3-5-haiku-latest",
  openai_compatible: "gpt-4o-mini",
};

export function ReportsPage({
  activeHorizon,
  activePrediction,
  activeRawPayload,
  cohortStudents,
  canWrite = true,
}: ReportsPageProps) {
  const customCohort = cohortStudents.filter((s) => s.source_origin !== "sample");

  const [audience, setAudience] = useState<AudienceType>("management");
  const [language, setLanguage] = useState<LanguageType>("ar");
  const [targetScope, setTargetScope] = useState<"auto" | "active_student" | "lifted_cohort" | "sample">(
    "auto"
  );
  const [provider, setProvider] = useState<AIProviderType>("local_fallback");
  // Strictly in-memory React state — never stored in localStorage/sessionStorage
  const [apiKey, setApiKey] = useState("");
  const [modelName, setModelName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [allowFallback, setAllowFallback] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ReportGenerationResponse | null>(null);
  const [quality, setQuality] = useState<import("../types/api").DataQualityResponse | null>(null);
  const [qualityLoading, setQualityLoading] = useState(false);

  const resolvedScope = (() => {
    if (targetScope !== "auto") return targetScope;
    if (audience === "student_plan" && activePrediction) return "active_student";
    if (customCohort.length > 0) return "lifted_cohort";
    if (activePrediction) return "active_student";
    return "sample";
  })();

  const handleGenerate = async (forceLocal = false) => {
    setLoading(true);
    setError(null);
    const chosenProvider: AIProviderType = forceLocal ? "local_fallback" : provider;
    try {
      const reqPayload: Parameters<typeof apiClient.generateReport>[0] = {
        audience,
        language,
        horizon: activeHorizon,
        ai_config: {
          provider: chosenProvider,
          api_key: forceLocal ? "" : apiKey.trim(),
          model: modelName.trim() || DEFAULT_MODELS[chosenProvider],
          base_url: baseUrl.trim(),
          allow_fallback: allowFallback,
        },
      };

      if (resolvedScope === "active_student" && activePrediction) {
        reqPayload.student_payload = activeRawPayload ?? {
          student_id: activePrediction.student_id,
        };
      } else if (resolvedScope === "lifted_cohort" && customCohort.length > 0) {
        reqPayload.students = customCohort.map((st) => ({
          ...(st.raw_payload ?? {}),
          student_id: st.student_id,
          subject: st.subject,
          G1: st.G1,
          ...(activeHorizon === "late" && st.G2 !== null ? { G2: st.G2 } : {}),
          absences: st.absences,
          failures: st.failures,
          studytime: st.studytime,
          risk_probability: st.risk_probability,
          risk_percent: st.risk_percent,
          risk_level: st.risk_level,
        }));
      }

      const res = await apiClient.generateReport(reqPayload);
      setReport(res);
    } catch (err) {
      setError(
        err instanceof APIClientError
          ? err.messageAr
          : "حدث خطأ أثناء توليد التقرير."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6" data-tour="reports">
      {/* Executive summary pastel tiles + data quality (ChatGPT widgets) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="editorial-card p-5">
          <h3 className="mb-4 text-base font-extrabold text-navy-900">الملخص التنفيذي للدفعة</h3>
          <ExecutiveTiles
            tiles={[
              {
                value: customCohort.length
                  ? `${Math.round(
                      customCohort.reduce((a, s) => a + (averagePct(s) ?? 0), 0) /
                        customCohort.length
                    )}%`
                  : "—",
                label: "متوسط المعدل العام",
                tone: "blue",
              },
              {
                value: String(customCohort.filter((s) => isRiskLevel(s.risk_level, "Low")).length),
                label: "طلاب بخطورة منخفضة",
                tone: "mint",
              },
              {
                value: String(customCohort.filter((s) => isRiskLevel(s.risk_level, "High")).length),
                label: "طلاب بخطورة عالية",
                tone: "cream",
              },
              {
                value: String(customCohort.length),
                label: "تقارير شهرية جاهزة للتوليد",
                tone: "lavender",
              },
            ]}
          />
        </section>
        <section className="editorial-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-navy-900">مراقب جودة البيانات</h3>
            <button
              type="button"
              disabled={qualityLoading}
              onClick={async () => {
                setQualityLoading(true);
                try {
                  setQuality(await apiClient.dataQuality(activeHorizon));
                } catch {
                  setQuality(null);
                } finally {
                  setQualityLoading(false);
                }
              }}
              className="rounded-btn border border-[#e5eaf1] bg-white px-3 py-1.5 text-xs font-bold text-navy-900 hover:border-teal-600 disabled:opacity-60"
            >
              {qualityLoading ? "جارٍ الفحص…" : "فحص سجلات جدول البيانات"}
            </button>
          </div>
          {quality ? (
            <>
              <div className="flex flex-wrap gap-2">
                <StatusPill tone="amber">مفقود: {quality.counts.missing_fields}</StatusPill>
                <StatusPill tone="lavender">تكرار: {quality.counts.duplicates}</StatusPill>
                <StatusPill tone="rose">تعارض: {quality.counts.conflicts}</StatusPill>
                <StatusPill tone="slate">غير صالح: {quality.counts.invalid_values}</StatusPill>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#64748b]">{quality.summary_ar}</p>
            </>
          ) : (
            <p className="text-sm leading-relaxed text-[#64748b]">
              يفحص الدرجات المفقودة والتكرارات والتعارضات في سجلات جداول بيانات جوجل ويطلب
              المراجعة قبل تحليل الذكاء الاصطناعي.
            </p>
          )}
        </section>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-zinc-900">
              استوديو التقارير الإدارية والتخصصية بالذكاء الاصطناعي
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              يدعم التشغيل عبر مفتاح ربط لمزود خارجي (OpenAI أو Gemini أو Anthropic أو مزود متوافق مع OpenAI) أو البديل المحلي الذكي بدون أي مفاتيح، مع تنقية تلقائية للبيانات الشخصية قبل إرسال أي بيانات خارجية.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
            <Lock className="h-3.5 w-3.5" />
            مفتاح الربط في الذاكرة فقط (لا يُحفظ في المتصفح أو القرص)
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">الجمهور المستهدف</label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as AudienceType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-800 focus:outline-none"
            >
              <option value="management">تقرير إداري تنفيذي لإدارة المدارس</option>
              <option value="specialist">تقرير تخصصي للمرشد والأخصائي الاجتماعي/النفسي</option>
              <option value="student_plan">تقرير خطة تحسين فردية مباشر</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">لغة التقرير</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-800 focus:outline-none"
            >
              <option value="ar">العربية التنفيذية (من اليمين إلى اليسار)</option>
              <option value="bilingual">ثنائي اللغة (عربي + إنجليزي)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">نطاق البيانات المشمولة</label>
            <select
              value={targetScope}
              onChange={(e) =>
                setTargetScope(
                  e.target.value as "auto" | "active_student" | "lifted_cohort" | "sample"
                )
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-800 focus:outline-none"
            >
              <option value="auto">
                تلقائي (الحالي:{" "}
                {resolvedScope === "active_student"
                  ? `الطالب ${activePrediction?.student_id}`
                  : resolvedScope === "lifted_cohort"
                  ? `الدفعة النشطة (${customCohort.length})`
                  : "العينة المرجعية"}
                )
              </option>
              {activePrediction && (
                <option value="active_student">
                  الطالب النشط فقط ({activePrediction.student_id})
                </option>
              )}
              {customCohort.length > 0 && (
                <option value="lifted_cohort">
                  الدفعة النشطة المدخلة/المستوردة ({customCohort.length} طالب)
                </option>
              )}
              <option value="sample">العينة المرجعية الكاملة لإثبات المفهوم (1044 سجلًا)</option>
            </select>
          </div>
        </div>

        {/* AI Provider Controls */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold text-zinc-900">
            <KeyRound className="h-4 w-4 text-emerald-800" />
            إعداد مزوّد الذكاء الاصطناعي (اختياري)
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المزوّد</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as AIProviderType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-800 focus:outline-none"
              >
                <option value="local_fallback">التشغيل المحلي الذكي (بدون مفتاح ربط)</option>
                <option value="openai">OpenAI (GPT)</option>
                <option value="gemini">Google Gemini</option>
                <option value="anthropic">Anthropic Claude</option>
                <option value="openai_compatible">نقطة نهاية متوافقة مع OpenAI</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                مفتاح الربط (في الذاكرة فقط)
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                disabled={provider === "local_fallback"}
                placeholder={provider === "local_fallback" ? "غير مطلوب محلياً" : "sk-... / AIza..."}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs ltr-num disabled:bg-slate-100 focus:border-emerald-800 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                النموذج (اختياري)
              </label>
              <input
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder={DEFAULT_MODELS[provider]}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs ltr-num focus:border-emerald-800 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                عنوان الأساس (للمزود المتوافق مع OpenAI)
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                disabled={provider !== "openai_compatible"}
                placeholder="https://api.openai.com/v1"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs ltr-num disabled:bg-slate-100 focus:border-emerald-800 focus:outline-none"
              />
            </div>
          </div>

          <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={allowFallback}
              onChange={(e) => setAllowFallback(e.target.checked)}
              className="rounded border-slate-300 text-emerald-800"
            />
            التحويل التلقائي للبديل المحلي الذكي عند تعذر الاتصال أو خلو المفتاح
          </label>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {canWrite ? (
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate(false)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-emerald-900 disabled:opacity-60 transition"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? "جارٍ إعداد التقرير..." : "توليد التقرير الآن"}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-900 bg-white px-4 py-2.5 text-sm font-bold text-zinc-900 hover:bg-stone-50 disabled:opacity-60 transition"
          >
            <Bot className="h-4 w-4" />
            توليد فوري بالبديل المحلي (بدون مزود خارجي)
          </button>
        </div>
        ) : (
          <p className="mt-4 rounded-btn border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900">
            وضع القراءة فقط (مرشد طلابي): يمكنك مراجعة المؤشرات وجودة البيانات،
            وتوليد التقارير متاح للإدارة والمعلمين.
          </p>
        )}
      </div>

      {/* Generated Report Preview */}
      {report && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <FileText className="h-5 w-5 text-zinc-900" />
              <span className="text-base font-extrabold text-zinc-900">معاينة التقرير المُنشأ</span>
              <span className="rounded-full bg-emerald-50/70 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                {modeLabelAr(report.generation_mode)} | {providerLabelAr(report.provider_used)} (
                {modelLabelAr(report.model_used)})
              </span>
              {report.pdpl_sanitized && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  منقّى وفق نظام حماية البيانات الشخصية
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  report.report_markdown,
                  `riyadh_schools_${audience}_${activeHorizon}.md`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900"
            >
              <Download className="h-4 w-4" />
              تنزيل التقرير (.md)
            </button>
          </div>

          {report.fallback_reason && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              ملاحظة التحويل للبديل المحلي: {fallbackReasonAr(report.fallback_reason)}
            </div>
          )}

          <div className="editorial-card overflow-hidden p-6 sm:p-8">
            <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
              <div>
                <p className="text-xs font-semibold tracking-wide text-emerald-800">
                  تقرير استشاري منسّق
                </p>
                <p className="text-xs text-zinc-500">
                  جاهز للعرض التنفيذي أو الحفظ بصيغة PDF
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-stone-50"
              >
                <Printer className="h-3.5 w-3.5" />
                طباعة / حفظ كـ PDF
              </button>
            </div>
            <article className="space-y-4 text-sm leading-8 text-zinc-800">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: (props) => (
                    <h1 className="border-b border-stone-200 pb-2 text-xl font-bold text-zinc-950" {...props} />
                  ),
                  h2: (props) => (
                    <h2 className="mt-6 text-lg font-bold text-zinc-900" {...props} />
                  ),
                  h3: (props) => (
                    <h3 className="mt-4 text-base font-bold text-emerald-900" {...props} />
                  ),
                  p: (props) => <p className="leading-8 text-zinc-700" {...props} />,
                  ul: (props) => <ul className="list-disc space-y-1.5 pr-6 text-zinc-700" {...props} />,
                  ol: (props) => <ol className="list-decimal space-y-1.5 pr-6 text-zinc-700" {...props} />,
                  blockquote: (props) => (
                    <blockquote
                      className="rounded-r-lg border-r-4 border-emerald-700 bg-emerald-50/60 px-4 py-2 text-zinc-800"
                      {...props}
                    />
                  ),
                  table: (props) => (
                    <div className="my-4 overflow-x-auto rounded-xl border border-stone-200">
                      <table className="w-full border-collapse text-right text-xs" {...props} />
                    </div>
                  ),
                  thead: (props) => <thead className="bg-stone-100 text-zinc-900" {...props} />,
                  th: (props) => <th className="border-b border-stone-200 px-3 py-2 font-bold" {...props} />,
                  td: (props) => <td className="border-b border-stone-100 px-3 py-2 text-zinc-700" {...props} />,
                  strong: (props) => <strong className="font-bold text-zinc-950" {...props} />,
                }}
              >
                {report.report_markdown}
              </ReactMarkdown>
            </article>
          </div>
        </div>
      )}
    </div>
  );
}
