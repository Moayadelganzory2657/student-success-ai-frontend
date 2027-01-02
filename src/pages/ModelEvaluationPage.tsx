import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  BookOpenText,
  Crosshair,
  Gauge,
  GitCompareArrows,
  Info,
  Layers,
  RefreshCw,
  Scale,
  SlidersHorizontal,
  TrendingDown,
  UserCheck,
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
import {
  Accordion,
  CheckRow,
  SectionHead,
  StatTile,
} from "../components/visual";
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

/* Expand closed accordions when printing so nothing is lost on paper. */
const PRINT_OPEN = "[&_.grid]:print:grid-rows-[1fr]";

function MetricBars({ model }: { model: EvaluatedModel }) {
  return (
    <ul className="space-y-3">
      {METRICS.map(({ key, labelAr, hintAr }) => {
        const pct = toPercent(model[key] as number | null | undefined);
        return (
          <li
            key={key}
            className="rounded-[16px] bg-[var(--surface-elevated)] px-3.5 py-3 ring-1 ring-[var(--border-hairline)]"
          >
            <div className="mb-1.5 flex flex-wrap items-baseline gap-2 text-sm">
              <span className="font-extrabold">{labelAr}</span>
              <span className="text-[13px] font-semibold text-[var(--text-muted)]">{hintAr}</span>
              <span className="ms-auto font-display text-xl font-extrabold text-navy-900 ltr-num dark:text-white">
                {formatPercent(model[key] as number | null | undefined)}
              </span>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-card)]"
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
      tone: "bg-[var(--tint-teal-bg)] text-[var(--tint-teal-text)]",
    },
    {
      value: cm.fp,
      title: "إيجابي خاطئ",
      desc: "إنذار زائد: دعمنا طالبًا كان سينجح غالبًا",
      tone: "bg-[var(--tint-gold-bg)] text-[var(--tint-gold-text)]",
    },
    {
      value: cm.fn,
      title: "سلبي خاطئ",
      desc: "فاتنا: تعثر طالب دون إنذار مبكر — الأخطر تربويًا",
      tone: "bg-[var(--tint-red-bg)] text-[var(--tint-red-text)]",
    },
    {
      value: cm.tn,
      title: "سلبي صحيح",
      desc: "لم ننذر، ونجح الطالب كما هو متوقع",
      tone: "bg-[var(--tint-blue-bg)] text-[var(--tint-blue-text)]",
    },
  ];
  return (
    <div>
      <div className="mb-2 grid grid-cols-2 gap-2 text-center text-[13px] font-extrabold text-[var(--text-muted)]">
        <span>تنبؤ النموذج: خطورة</span>
        <span>تنبؤ النموذج: لا خطورة</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[cells[0], cells[2], cells[1], cells[3]].map((cell) => (
          <div
            key={cell.title}
            className={`rounded-2xl p-3 ring-1 ring-[var(--border-hairline)] ${cell.tone}`}
          >
            <p className="font-display text-3xl font-extrabold ltr-num">{cell.value ?? "—"}</p>
            <p className="text-xs font-extrabold">{cell.title}</p>
            <p className="mt-0.5 text-[13px] font-semibold leading-relaxed opacity-80">
              {cell.desc}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[13px] font-semibold text-[var(--text-muted)]">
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
              <line x1={sx(v)} y1={sy(0)} x2={sx(v)} y2={sy(1)} stroke="var(--border-hairline)" strokeWidth="1" />
              <line x1={sx(0)} y1={sy(v)} x2={sx(1)} y2={sy(v)} stroke="var(--border-hairline)" strokeWidth="1" />
              <text x={sx(v)} y={H - PAD + 16} textAnchor="middle" fontSize="13" fill="var(--text-muted)">
                {Math.round(v * 100)}%
              </text>
              <text x={PAD - 6} y={sy(v) + 3} textAnchor="end" fontSize="13" fill="var(--text-muted)">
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
      <figcaption className="mt-1 text-center text-[13px] font-semibold leading-relaxed text-[var(--text-muted)]">
        الأفقي: الاحتمال المتوقع · العمودي: التعثر المشاهد. الذهبي المتقطع = معايرة مثالية.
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

  const datasetTiles: { value: string; label: string }[] = [];
  if (typeof data?.dataset?.n === "number")
    datasetTiles.push({ value: String(data.dataset.n), label: "سجل في مجموعة البيانات" });
  if (typeof data?.test_size === "number")
    datasetTiles.push({
      value: data.test_size <= 1 ? `${Math.round(data.test_size * 100)}%` : String(data.test_size),
      label: "مجموعة الاختبار المحجوبة",
    });
  if (typeof data?.seed === "number")
    datasetTiles.push({ value: String(data.seed), label: "بذرة العشوائية (لإعادة الإنتاج)" });

  return (
    <div className="space-y-5" data-tour="evaluation">
      <section className="editorial-card overflow-hidden">
        <div className="px-5 pt-5 sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <BarChart3 className="h-6 w-6 text-teal-600" aria-hidden /> تقييم النموذج والجودة
          </h2>
          <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">
            أداء النماذج على اختبار محجوب، وفحص عدالة، وحركة الخطورة بعد التدخلات.
            {data?.generated_at && <> · آخر تقييم: {formatDateTimeAr(data.generated_at)}</>}
          </p>
        </div>
        <div
          className="no-print flex flex-wrap gap-2 px-5 py-4 sm:px-6"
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
                  : "inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-bold transition hover:border-teal-600 hover:text-teal-700"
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
          <div className="no-print flex flex-wrap items-center gap-3">
            <div role="group" aria-label="أفق التقييم"
              className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0.5 text-xs font-extrabold">
              <button type="button" aria-pressed={horizon === "early"} onClick={() => setHorizon("early")}
                className={`rounded-lg px-4 py-2 transition ${horizon === "early" ? "bg-navy-900 text-white" : "text-[var(--text-muted)] hover:text-navy-900 dark:hover:text-white"}`}>
                الأفق المبكر — إنذار أبكر
              </button>
              <button type="button" aria-pressed={horizon === "late"} onClick={() => setHorizon("late")}
                className={`rounded-lg px-4 py-2 transition ${horizon === "late" ? "bg-navy-900 text-white" : "text-[var(--text-muted)] hover:text-navy-900 dark:hover:text-white"}`}>
                الأفق المتأخر — أدق
              </button>
            </div>
            <button type="button" onClick={() => void load()} disabled={loading}
              className="ms-auto inline-flex items-center gap-1.5 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-extrabold hover:border-teal-600 hover:text-teal-700 disabled:opacity-60">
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
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                {models.map(([key, model]) => (
                  <article key={key} className="editorial-card print-card p-5 sm:p-6">
                    <SectionHead
                      icon={<Gauge />}
                      tone="teal"
                      title={model.label_ar || modelLabelAr(key.replace(/_/g, " "))}
                      sub={horizon === "early" ? "الأفق المبكر" : "الأفق المتأخر"}
                    />
                    <MetricBars model={model} />
                    <div className={`mt-4 space-y-3 ${PRINT_OPEN}`}>
                      <Accordion icon={<Layers />} tone="amber" title="جدول الالتباس (أعداد مجموعة الاختبار)">
                        <ConfusionMatrixGrid model={model} />
                      </Accordion>
                      <Accordion icon={<Crosshair />} tone="teal" title="منحنى المعايرة">
                        <CalibrationCurve bins={model.calibration ?? []} />
                      </Accordion>
                    </div>
                  </article>
                ))}
              </div>

              <section className={`space-y-3 ${PRINT_OPEN}`} aria-label="حدود البيانات وكيف تُقرأ الأرقام">
                <Accordion icon={<AlertTriangle />} tone="amber"
                  title={`حدود البيانات بصراحة${data?.dataset?.name_ar ? ` — ${data.dataset.name_ar}` : ""}`}>
                <p className="text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
                  {data?.dataset?.note_ar ||
                    "التقييم على مجموعة بيانات مرجعية مفتوحة، لا على طلاب مدرستكم الفعليين؛ الأداء المحلي قد يختلف ويحتاج تحققًا على بيانات حقيقية قبل الاعتماد الكامل."}
                </p>
                {datasetTiles.length > 0 && (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {datasetTiles.map((tile) => (
                      <StatTile key={tile.label} value={tile.value} label={tile.label} tone="gold" />
                    ))}
                  </div>
                )}
                </Accordion>
                <Accordion icon={<Info />} tone="navy" title="كيف تُقرأ هذه الأرقام؟">
                  <ul className="space-y-3">
                    <CheckRow icon={<Gauge />} tone="teal" title="ابدأ بالاستدعاء وF1"
                      text="الاستدعاء يقيس من التقطناهم مبكرًا، وF1 يوازن الضبط والاستدعاء؛ الدقة العامة وحدها قد تخدع عند قلة المتعثرين." />
                    <CheckRow icon={<Layers />} tone="amber" title="ثم جدول الالتباس"
                      text="الأعداد الصريحة تُظهر كلفة كل نوع خطأ، وأخطرها السلبي الخاطئ: متعثر فاتنا دون إنذار." />
                    <CheckRow icon={<Crosshair />} tone="navy" title="ثم المعايرة"
                      text="‏70% يجب أن تعني نحو 7 من 10 مشابهين تعثروا فعلًا؛ كلما اقترب المنحنى من الذهبي المتقطع صدق الاحتمال." />
                    <CheckRow icon={<UserCheck />} tone="mint" title="أرقام مرجعية"
                      text="المبكر للإنذار والمتأخر لتأكيد الأولويات، وأي قرار عن طالب يراجعه المرشد أولًا." />
                  </ul>
                </Accordion>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
