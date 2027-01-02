import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  BookOpenText,
  Gauge,
  GitCompareArrows,
  Info,
  RefreshCw,
  Scale,
  SlidersHorizontal,
  TrendingDown,
  Waves,
} from "lucide-react";
import { apiClient } from "../api/client";
import {
  FairnessSection,
  InterventionImpactSection,
  QualityEmpty,
  QualityError,
  QualityLoading,
  errorTextAr,
} from "../components/QualitySections";
import {
  BaselinesSection,
  CrossValidationSection,
  DriftSection,
  PublicationSection,
  ThresholdSection,
} from "../components/EvaluationUpgrades";
import { formatPercent, toPercent } from "../lib/features";
import { formatDateTimeAr, modelLabelAr } from "../lib/arabic";
import type {
  CalibrationBin,
  CohortStudentItem,
  EvaluatedModel,
  HorizonType,
  ModelEvaluationResponse,
} from "../types/api";

/**
 * «تقييم النموذج» — held-out test metrics for both horizons/models,
 * confusion matrix, calibration curve, plus fairness and intervention
 * impact tabs. Numbers come from GET /api/v1/model/evaluation; the page
 * explains them in plain Arabic and states the dataset limits honestly.
 */

const METRICS: { key: keyof EvaluatedModel; labelAr: string; hintAr: string }[] = [
  { key: "accuracy", labelAr: "الدقة العامة", hintAr: "نسبة التصنيفات الصحيحة إجمالًا" },
  { key: "precision", labelAr: "الضبط (Precision)", hintAr: "من كل إنذار خطورة، كم كان حقيقيًا؟" },
  { key: "recall", labelAr: "الاستدعاء (Recall)", hintAr: "من كل طالب تعثر فعلًا، كم التقطنا مبكرًا؟" },
  { key: "f1", labelAr: "مقياس F1", hintAr: "توازن بين الضبط والاستدعاء" },
  { key: "roc_auc", labelAr: "مساحة منحنى ROC", hintAr: "قدرة التمييز بين المتعثر والناجح" },
];

type Tab = "models" | "cv" | "baselines" | "threshold" | "drift" | "fairness" | "impact" | "publication";

function MetricBars({ model }: { model: EvaluatedModel }) {
  return (
    <ul className="space-y-3">
      {METRICS.map(({ key, labelAr, hintAr }) => {
        const pct = toPercent(model[key] as number | null | undefined);
        return (
          <li key={key}>
            <div className="mb-1 flex flex-wrap items-baseline gap-2 text-sm">
              <span className="font-bold text-[#172033]">{labelAr}</span>
              <span className="text-[13px] font-semibold text-[#64748b]">{hintAr}</span>
              <span className="ms-auto font-extrabold text-navy-900 ltr-num">
                {formatPercent(model[key] as number | null | undefined)}
              </span>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-[#eef2f7]"
              role="img"
              aria-label={`${labelAr}: ${pct === null ? "غير متاح" : `${pct.toFixed(1)}%`}`}
            >
              <div
                className="risk-bar-fill h-full rounded-full bg-gradient-to-l from-navy-800 to-teal-600"
                style={{ width: `${pct === null ? 0 : Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ConfusionMatrixGrid({ model }: { model: EvaluatedModel }) {
  const cm = model.confusion_matrix;
  if (!cm || [cm.tp, cm.fp, cm.tn, cm.fn].every((v) => v === null || v === undefined)) {
    return (
      <QualityEmpty
        title="جدول الالتباس غير متاح"
        hint="لم يُرجع الخادم أعداد التصنيف لهذا النموذج."
      />
    );
  }
  const cells = [
    {
      value: cm.tp,
      title: "إيجابي صحيح",
      desc: "أنذرنا بالخطورة وتعرّض الطالب فعلًا للتعثر",
      tone: "bg-teal-50 ring-teal-100 text-teal-800",
    },
    {
      value: cm.fp,
      title: "إيجابي خاطئ",
      desc: "إنذار زائد: دعمنا طالبًا كان سينجح غالبًا",
      tone: "bg-amber-50 ring-amber-200 text-amber-800",
    },
    {
      value: cm.fn,
      title: "سلبي خاطئ",
      desc: "فاتنا: تعثر طالب دون إنذار مبكر — الأخطر تربويًا",
      tone: "bg-rose-50 ring-rose-200 text-rose-800",
    },
    {
      value: cm.tn,
      title: "سلبي صحيح",
      desc: "لم ننذر، ونجح الطالب كما هو متوقع",
      tone: "bg-[#f5f7fb] ring-[#e5eaf1] text-navy-800",
    },
  ];
  return (
    <div>
      <div className="mb-2 grid grid-cols-2 gap-2 text-center text-[13px] font-extrabold text-[#64748b]">
        <span>تنبؤ النموذج: خطورة</span>
        <span>تنبؤ النموذج: لا خطورة</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[cells[0], cells[2], cells[1], cells[3]].map((cell) => (
          <div key={cell.title} className={`rounded-2xl p-3 ring-1 ${cell.tone}`}>
            <p className="text-2xl font-extrabold ltr-num">{cell.value ?? "—"}</p>
            <p className="text-xs font-extrabold">{cell.title}</p>
            <p className="mt-0.5 text-[13px] leading-relaxed opacity-80">{cell.desc}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[13px] font-semibold text-[#64748b]">
        الصف الأول: تعثر فعليًا · الصف الثاني: لم يتعثر. الأعداد من مجموعة الاختبار
        المحجوبة عن التدريب.
      </p>
    </div>
  );
}

function CalibrationCurve({ bins }: { bins: CalibrationBin[] }) {
  const points = bins
    .filter(
      (b) =>
        typeof b.mean_predicted === "number" &&
        typeof b.observed_rate === "number" &&
        (b.count ?? 1) > 0
    )
    .map((b) => ({
      x: Math.min(1, Math.max(0, (toPercent(b.mean_predicted) ?? 0) / 100)),
      y: Math.min(1, Math.max(0, (toPercent(b.observed_rate) ?? 0) / 100)),
      count: b.count ?? null,
    }))
    .sort((a, b) => a.x - b.x);

  if (points.length < 2) {
    return (
      <QualityEmpty
        title="منحنى المعايرة غير متاح"
        hint="لا توجد فئات احتمالية كافية لرسم المعايرة لهذا النموذج."
      />
    );
  }

  const W = 320;
  const H = 240;
  const PAD = 34;
  const sx = (v: number) => PAD + v * (W - PAD * 2);
  const sy = (v: number) => H - PAD - v * (H - PAD * 2);
  const polyline = points.map((p) => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ");

  return (
    <figure>
      <div dir="ltr" className="flex justify-center">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full max-w-sm"
          role="img"
          aria-label="منحنى معايرة: الاحتمال المتوقع مقابل المعدل المشاهد فعليًا"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <g key={v}>
              <line x1={sx(v)} y1={sy(0)} x2={sx(v)} y2={sy(1)} stroke="#e5eaf1" strokeWidth="1" />
              <line x1={sx(0)} y1={sy(v)} x2={sx(1)} y2={sy(v)} stroke="#e5eaf1" strokeWidth="1" />
              <text x={sx(v)} y={H - PAD + 16} textAnchor="middle" fontSize="13" fill="#64748b">
                {Math.round(v * 100)}%
              </text>
              <text x={PAD - 6} y={sy(v) + 3} textAnchor="end" fontSize="13" fill="#64748b">
                {Math.round(v * 100)}%
              </text>
            </g>
          ))}
          {/* perfect calibration diagonal */}
          <line
            x1={sx(0)}
            y1={sy(0)}
            x2={sx(1)}
            y2={sy(1)}
            stroke="#F3B544"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          <polyline points={polyline} fill="none" stroke="#18A6A0" strokeWidth="2.5" />
          {points.map((p, i) => (
            <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="4" fill="#102B55" stroke="#fff" strokeWidth="1.5">
              <title>
                {`متوقع ${Math.round(p.x * 100)}% · مشاهد ${Math.round(p.y * 100)}%${p.count ? ` · ${p.count} طالب` : ""}`}
              </title>
            </circle>
          ))}
        </svg>
      </div>
      <figcaption className="mt-1 text-center text-[13px] font-semibold leading-relaxed text-[#64748b]">
        المحور الأفقي: الاحتمال الذي توقعه النموذج · العمودي: نسبة التعثر المشاهدة
        فعليًا. الخط الذهبي المتقطع = معايرة مثالية؛ كلما اقترب المنحنى الأخضر منه
        كان «احتمال 70%» يعني فعلًا نحو 70%.
      </figcaption>
    </figure>
  );
}

export function ModelEvaluationPage({
  cohortStudents,
  isAdmin = false,
}: {
  cohortStudents: CohortStudentItem[];
  /** Publication workbook/abstract are admin-gated, like research export. */
  isAdmin?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("models");
  const [horizon, setHorizon] = useState<HorizonType>("early");
  const [data, setData] = useState<ModelEvaluationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await apiClient.getModelEvaluation());
    } catch (err) {
      setError(errorTextAr(err, "تعذر جلب تقييم النموذج من الخادم."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const models = useMemo(() => {
    const record = data?.horizons?.[horizon]?.models ?? {};
    return Object.entries(record).filter(([, m]) => m && typeof m === "object");
  }, [data, horizon]);

  const tabs: { id: Tab; labelAr: string; icon: typeof Gauge }[] = [
    { id: "models", labelAr: "أداء النماذج", icon: Gauge },
    { id: "cv", labelAr: "التحقق المتقاطع", icon: GitCompareArrows },
    { id: "baselines", labelAr: "خطوط الأساس", icon: BarChart3 },
    { id: "threshold", labelAr: "تحليل العتبة", icon: SlidersHorizontal },
    { id: "drift", labelAr: "انحراف البيانات", icon: Waves },
    { id: "fairness", labelAr: "فحص العدالة", icon: Scale },
    { id: "impact", labelAr: "أثر التدخلات", icon: TrendingDown },
    { id: "publication", labelAr: "النشر والملخص", icon: BookOpenText },
  ];
  const horizonTabs: Tab[] = ["models", "cv", "baselines", "threshold"];

  return (
    <div className="space-y-5" data-tour="evaluation">
      <section className="editorial-card overflow-hidden">
        <div className="bg-navy-900 px-5 py-5 text-white sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <BarChart3 className="h-6 w-6 text-gold-400" aria-hidden /> تقييم النموذج
            والجودة
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-navy-100">
            كيف نعرف أن مؤشر الخطورة جدير بالثقة؟ هنا أداء النماذج على بيانات اختبار
            لم ترها أثناء التدريب، وفحص عدالة بين الفئات، وقياس حركة الخطورة بعد
            التدخلات — بأرقام صريحة وحدود معلنة.
          </p>
          {data?.generated_at && (
            <p className="mt-2 text-xs font-semibold text-navy-100">
              آخر تقييم: {formatDateTimeAr(data.generated_at)}
            </p>
          )}
        </div>
        <div
          className="flex flex-wrap gap-2 px-5 py-4 sm:px-6"
          role="tablist"
          aria-label="أقسام الجودة والبحث"
        >
          {tabs.map(({ id, labelAr, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={
                tab === id
                  ? "inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-4 py-2 text-xs font-extrabold text-white"
                  : "inline-flex items-center gap-1.5 rounded-full border border-[#e5eaf1] bg-white px-4 py-2 text-xs font-bold text-navy-800 transition hover:border-teal-600 hover:text-teal-700"
              }
            >
              <Icon className="h-4 w-4" aria-hidden /> {labelAr}
            </button>
          ))}
        </div>
      </section>

      {tab === "fairness" && <FairnessSection cohortStudents={cohortStudents} />}
      {tab === "impact" && <InterventionImpactSection />}
      {tab === "drift" && <DriftSection />}
      {tab === "publication" && <PublicationSection isAdmin={isAdmin} />}

      {horizonTabs.includes(tab) && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="أفق التقييم"
              className="inline-flex rounded-xl border border-[#e5eaf1] bg-white p-0.5 text-xs font-extrabold"
            >
              <button
                type="button"
                aria-pressed={horizon === "early"}
                onClick={() => setHorizon("early")}
                className={`rounded-lg px-4 py-2 transition ${
                  horizon === "early" ? "bg-navy-900 text-white" : "text-[#64748b] hover:text-navy-900"
                }`}
              >
                الأفق المبكر
              </button>
              <button
                type="button"
                aria-pressed={horizon === "late"}
                onClick={() => setHorizon("late")}
                className={`rounded-lg px-4 py-2 transition ${
                  horizon === "late" ? "bg-navy-900 text-white" : "text-[#64748b] hover:text-navy-900"
                }`}
              >
                الأفق المتأخر
              </button>
            </div>
            <p className="text-xs font-semibold leading-relaxed text-[#64748b]">
              {horizon === "early"
                ? "المبكر: قبل درجة الفترة الثانية — إنذار أبكر لكن أصعب."
                : "المتأخر: بعد درجة الفترة الثانية — أدق، لكن وقت التدخل أقصر."}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="ms-auto inline-flex items-center gap-1.5 rounded-btn border border-[#e5eaf1] bg-white px-3 py-2 text-xs font-extrabold text-navy-900 hover:border-teal-600 hover:text-teal-700 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden /> تحديث التقييم
            </button>
          </div>

          {tab !== "models" ? (
            loading ? (
              <section className="editorial-card p-5">
                <QualityLoading label="جارٍ جلب تقييم النماذج من الخادم…" />
              </section>
            ) : error ? (
              <QualityError message={error} onRetry={() => void load()} />
            ) : tab === "cv" ? (
              <CrossValidationSection data={data} horizon={horizon} />
            ) : tab === "baselines" ? (
              <BaselinesSection data={data} horizon={horizon} />
            ) : (
              <ThresholdSection data={data} horizon={horizon} />
            )
          ) : loading ? (
            <section className="editorial-card p-5">
              <QualityLoading label="جارٍ جلب تقييم النماذج من الخادم…" />
            </section>
          ) : error ? (
            <QualityError message={error} onRetry={() => void load()} />
          ) : models.length === 0 ? (
            <section className="editorial-card p-5">
              <QualityEmpty
                title="لا توجد نتائج تقييم لهذا الأفق بعد"
                hint="لم يُرجع الخادم مقاييس نماذج لهذا الأفق. قد يحتاج التقييم إلى إعادة تشغيل على الخادم."
              />
            </section>
          ) : (
            <>
              <section className="rounded-2xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
                <p className="flex items-start gap-2 text-sm leading-relaxed text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>
                    <strong>حدود البيانات بصراحة:</strong>{" "}
                    {data?.dataset?.note_ar ||
                      "التقييم على مجموعة بيانات مرجعية مفتوحة، لا على طلاب مدرستكم الفعليين؛ الأداء المحلي قد يختلف ويحتاج تحققًا على بيانات حقيقية قبل الاعتماد الكامل."}
                    {data?.dataset?.name_ar ? <> المجموعة: {data.dataset.name_ar}.</> : null}
                    {typeof data?.dataset?.n === "number" ? (
                      <>
                        {" "}
                        الحجم: <span className="ltr-num font-bold">{data.dataset.n}</span> سجل.
                      </>
                    ) : null}
                    {typeof data?.test_size === "number" ? (
                      <>
                        {" "}
                        مجموعة الاختبار:{" "}
                        <span className="ltr-num font-bold">
                          {data.test_size <= 1 ? `${Math.round(data.test_size * 100)}%` : data.test_size}
                        </span>
                        .
                      </>
                    ) : null}
                    {typeof data?.seed === "number" ? (
                      <>
                        {" "}
                        بذرة العشوائية: <span className="ltr-num font-bold">{data.seed}</span>{" "}
                        (لإعادة إنتاج النتائج).
                      </>
                    ) : null}
                  </span>
                </p>
              </section>

              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                {models.map(([key, model]) => (
                  <article key={key} className="editorial-card p-5">
                    <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-navy-900">
                      <Gauge className="h-5 w-5 text-teal-600" aria-hidden />
                      {model.label_ar || modelLabelAr(key.replace(/_/g, " "))}
                      <span className="h-1.5 w-8 rounded-full bg-gold-400" aria-hidden />
                    </h3>
                    <MetricBars model={model} />
                    <h4 className="mb-2 mt-5 text-sm font-extrabold text-navy-900">
                      جدول الالتباس (أعداد مجموعة الاختبار)
                    </h4>
                    <ConfusionMatrixGrid model={model} />
                    <h4 className="mb-2 mt-5 text-sm font-extrabold text-navy-900">
                      منحنى المعايرة
                    </h4>
                    <CalibrationCurve bins={model.calibration ?? []} />
                  </article>
                ))}
              </div>

              <section className="editorial-card p-5">
                <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-navy-900">
                  <Info className="h-5 w-5 text-teal-600" aria-hidden /> ماذا تعني هذه
                  الأرقام؟
                </h3>
                <ul className="space-y-2.5 text-sm leading-relaxed text-[#475569]">
                  <li>
                    <strong className="text-navy-900">الاستدعاء أهم رقم تربويًا:</strong>{" "}
                    كل نقطة ناقصة فيه تعني طالبًا تعثر دون أن نلتقطه مبكرًا. نظام إنذار
                    مبكر يفضّل إنذارًا زائدًا أحيانًا على فوات طالب يحتاج الدعم.
                  </li>
                  <li>
                    <strong className="text-navy-900">الضبط يحمي وقت المرشد:</strong>{" "}
                    إذا انخفض، كثرت الإنذارات الزائفة وتشتت جهد المتابعة على طلاب
                    بخير. التوازن بينه وبين الاستدعاء يلخصه مقياس F1.
                  </li>
                  <li>
                    <strong className="text-navy-900">الدقة العامة قد تخدع:</strong>{" "}
                    إذا كان المتعثرون أقلية، يستطيع نموذج كسول أن يحقق دقة عالية
                    بالتنبؤ «ناجح» للجميع — لذلك لا تُقرأ وحدها أبدًا.
                  </li>
                  <li>
                    <strong className="text-navy-900">المعايرة تجعل الاحتمال صادقًا:</strong>{" "}
                    مؤشر خطورة 70% يجب أن يعني أن نحو 7 من كل 10 طلاب مشابهين تعثروا
                    فعلًا، لا مجرد ترتيب نسبي بين الطلاب.
                  </li>
                  <li>
                    <strong className="text-navy-900">الأفق المتأخر أدق دائمًا تقريبًا</strong>{" "}
                    لأنه يرى درجة الفترة الثانية، لكن قيمته العملية أقل إن تأخر التدخل.
                    لهذا يعمل النظام بالأفقين: مبكر للإنذار، ومتأخر لتأكيد الأولويات.
                  </li>
                  <li>
                    هذه الأرقام على بيانات مرجعية؛ قبل أي قرار مصيري عن طالب، يراجع
                    المرشد ملفه وظروفه — النموذج مساند لا حاكم.
                  </li>
                </ul>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
