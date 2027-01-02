import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpenText,
  Check,
  Copy,
  FileSpreadsheet,
  Gauge,
  GitCompareArrows,
  Info,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Waves,
} from "lucide-react";
import { apiClient, downloadBlobFile } from "../api/client";
import {
  QualityEmpty,
  QualityError,
  QualityLoading,
  errorTextAr,
} from "./QualitySections";
import { formatPercent, toPercent } from "../lib/features";
import { dataKeyLabelAr, modelLabelAr, summaryValueAr } from "../lib/arabic";
import type {
  AbstractResponse,
  BaselineResult,
  HorizonType,
  MetricStat,
  ModelDriftResponse,
  ModelEvaluationResponse,
  ThresholdSweepPoint,
} from "../types/api";

/**
 * Quality-upgrade sections for «تقييم النموذج»: cross-validation, baselines,
 * threshold sweep, data drift, and publication/abstract export.
 *
 * Backend blocks are optional and their exact nesting may vary while the
 * contract settles, so every extractor below is defensive: it accepts the
 * documented shape plus flat/per-horizon variants, and each section renders
 * an honest empty state instead of invented numbers when data is absent.
 */

const METRIC_KEYS = ["accuracy", "precision", "recall", "f1", "roc_auc"] as const;
type MetricKey = (typeof METRIC_KEYS)[number];
const METRIC_LABELS: Record<MetricKey, string> = {
  accuracy: "الدقة العامة",
  precision: "الضبط",
  recall: "الاستدعاء",
  f1: "مقياس F1",
  roc_auc: "مساحة ROC",
};

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Normalize a metric that may be a plain number or a {mean,...} stat. */
function statOf(source: Record<string, unknown>, key: MetricKey): MetricStat | null {
  const metrics = isRecord(source.metrics) ? source.metrics : null;
  const raw = metrics?.[key] ?? source[key];
  if (typeof raw === "number") return { mean: raw };
  if (isRecord(raw)) return raw as MetricStat;
  const mean = num(source[`${key}_mean`]);
  if (mean === null) return null;
  return {
    mean,
    std: num(source[`${key}_std`]),
    ci_low: num(source[`${key}_ci_low`]),
    ci_high: num(source[`${key}_ci_high`]),
  };
}

function ciOf(stat: MetricStat | null): [number, number] | null {
  if (!stat) return null;
  const pair = stat.bootstrap_ci;
  if (Array.isArray(pair) && pair.length >= 2) {
    const lo = num(pair[0]);
    const hi = num(pair[1]);
    if (lo !== null && hi !== null) return [Math.min(lo, hi), Math.max(lo, hi)];
  }
  if (isRecord(pair)) {
    const lo = num(pair.low);
    const hi = num(pair.high);
    if (lo !== null && hi !== null) return [Math.min(lo, hi), Math.max(lo, hi)];
  }
  const lo = num(stat.ci_low) ?? num(stat.ci95_low) ?? num(stat.lower);
  const hi = num(stat.ci_high) ?? num(stat.ci95_high) ?? num(stat.upper);
  if (lo === null || hi === null) return null;
  return [Math.min(lo, hi), Math.max(lo, hi)];
}

function SectionShell({
  icon: Icon,
  title,
  intro,
  children,
  action,
}: {
  icon: typeof Gauge;
  title: string;
  intro: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="editorial-card p-5" aria-label={title}>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-navy-900">
          <Icon className="h-5 w-5 text-teal-600" aria-hidden /> {title}
          <span className="h-1.5 w-8 rounded-full bg-gold-400" aria-hidden />
        </h3>
        {action}
      </div>
      <p className="mb-4 text-sm leading-relaxed text-[#64748b]">{intro}</p>
      {children}
    </section>
  );
}

function RefreshButton({ onClick, busy }: { onClick: () => void; busy?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="ms-auto inline-flex items-center gap-1.5 rounded-btn border border-[#e5eaf1] bg-white px-3 py-1.5 text-xs font-extrabold text-navy-900 hover:border-teal-600 hover:text-teal-700 disabled:opacity-60"
    >
      <RefreshCw className="h-3.5 w-3.5" aria-hidden /> تحديث
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Cross-validation: 5-fold mean ± std + bootstrap CI error bars.     */
/* ------------------------------------------------------------------ */

interface CvModel {
  key: string;
  labelAr: string;
  stats: Partial<Record<MetricKey, MetricStat>>;
}

function extractCv(
  data: ModelEvaluationResponse | null,
  horizon: HorizonType
): { models: CvModel[]; folds: number | null; noteAr: string | null } {
  const empty = { models: [], folds: null, noteAr: null };
  if (!data) return empty;
  const top = isRecord(data.cross_validation) ? data.cross_validation : null;
  const perHorizon = isRecord(data.horizons?.[horizon]?.cross_validation)
    ? (data.horizons?.[horizon]?.cross_validation as Record<string, unknown>)
    : null;
  const nested = top && isRecord(top.horizons) && isRecord(top.horizons[horizon])
    ? (top.horizons[horizon] as Record<string, unknown>)
    : top && isRecord(top[horizon])
      ? (top[horizon] as Record<string, unknown>)
      : null;

  for (const block of [perHorizon, nested, top]) {
    if (!block) continue;
    const rawModels = block.models;
    let entries: [string, Record<string, unknown>][] = [];
    if (Array.isArray(rawModels)) {
      entries = rawModels
        .filter(isRecord)
        .map((m, i) => [String(m.key ?? m.name ?? `model-${i}`), m]);
    } else if (isRecord(rawModels)) {
      entries = Object.entries(rawModels).filter(([, v]) => isRecord(v)) as [
        string,
        Record<string, unknown>,
      ][];
    } else {
      // Bare model record: {random_forest: {metrics: {...}}, ...}
      entries = Object.entries(block).filter(
        ([k, v]) =>
          isRecord(v) &&
          !["horizons", "early", "late"].includes(k) &&
          METRIC_KEYS.some((metric) => statOf(v, metric) !== null)
      ) as [string, Record<string, unknown>][];
    }
    const models: CvModel[] = entries
      .map(([key, model]) => {
        const stats: Partial<Record<MetricKey, MetricStat>> = {};
        for (const metric of METRIC_KEYS) {
          const stat = statOf(model, metric);
          if (stat && num(stat.mean) !== null) stats[metric] = stat;
        }
        return {
          key,
          labelAr:
            (typeof model.label_ar === "string" && model.label_ar) ||
            modelLabelAr(key.replace(/_/g, " ")),
          stats,
        };
      })
      .filter((m) => Object.keys(m.stats).length > 0);
    if (models.length > 0) {
      return {
        models,
        folds: num(block.n_splits) ?? num(block.folds) ?? num(top?.n_splits) ?? num(top?.folds),
        noteAr:
          (typeof block.interpretation_ar === "string" && block.interpretation_ar) ||
          (typeof block.note_ar === "string" && block.note_ar) ||
          (typeof top?.note_ar === "string" && top.note_ar) ||
          null,
      };
    }
  }
  return empty;
}

function CiErrorBar({ stat, labelAr }: { stat: MetricStat; labelAr: string }) {
  const mean = toPercent(stat.mean);
  const ci = ciOf(stat);
  const lo = ci ? toPercent(ci[0]) : null;
  const hi = ci ? toPercent(ci[1]) : null;
  if (mean === null) return null;
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  return (
    <div
      className="relative h-6 w-full"
      role="img"
      aria-label={`${labelAr}: المتوسط ${mean.toFixed(1)}%${
        lo !== null && hi !== null ? `، فترة الثقة من ${lo.toFixed(1)}% إلى ${hi.toFixed(1)}%` : ""
      }`}
    >
      <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-[#eef2f7]" />
      {lo !== null && hi !== null && (
        <>
          <div
            className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-teal-600/25"
            style={{ insetInlineStart: `${clamp(lo)}%`, width: `${Math.max(0.5, clamp(hi) - clamp(lo))}%` }}
          />
          {[lo, hi].map((edge, i) => (
            <div
              key={i}
              className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 rounded bg-teal-700"
              style={{ insetInlineStart: `calc(${clamp(edge)}% - 1px)` }}
            />
          ))}
        </>
      )}
      <div
        className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-navy-900 ring-2 ring-white"
        style={{ insetInlineStart: `calc(${clamp(mean)}% - 7px)` }}
      />
    </div>
  );
}

export function CrossValidationSection({
  data,
  horizon,
}: {
  data: ModelEvaluationResponse | null;
  horizon: HorizonType;
}) {
  const { models, folds, noteAr } = useMemo(() => extractCv(data, horizon), [data, horizon]);

  const interpretation = useMemo(() => {
    if (models.length === 0) return null;
    const widths = models
      .map((m) => {
        const ci = ciOf(m.stats.f1 ?? m.stats.roc_auc ?? null);
        return ci ? { label: m.labelAr, width: (toPercent(ci[1]) ?? 0) - (toPercent(ci[0]) ?? 0) } : null;
      })
      .filter((w): w is { label: string; width: number } => w !== null)
      .sort((a, b) => b.width - a.width);
    const widest = widths[0];
    return widest
      ? `أوسع فترة ثقة عند «${widest.label}» (نحو ${widest.width.toFixed(1)} نقطة مئوية)، أي أن أداءه أقل استقرارًا عبر تقسيمات البيانات. إذا تداخلت فترات ثقة نموذجين، فالفرق بين متوسطيهما ليس حاسمًا إحصائيًا ولا يبرر وحده اختيار أحدهما.`
      : "الانحراف المعياري الصغير عبر الطيات يعني أداءً مستقرًا لا يعتمد على تقسيمة بيانات واحدة محظوظة؛ وكلما كبر، ازدادت حساسية النموذج لتركيبة الدفعة.";
  }, [models]);

  return (
    <SectionShell
      icon={GitCompareArrows}
      title="التحقق المتقاطع"
      intro={`بدل تقسيمة اختبار واحدة، يُدرَّب النموذج ويُختبر على ${folds ?? 5} طيات متبادلة من البيانات، فنقرأ المتوسط ± الانحراف المعياري وفترة ثقة Bootstrap: أين يقع الأداء الحقيقي غالبًا، وكم يتذبذب.`}
    >
      {models.length === 0 ? (
        <QualityEmpty
          title="نتائج التحقق المتقاطع غير متاحة بعد"
          hint="لم يُرجع الخادم كتلة cross_validation لهذا الأفق. عند توفرها ستظهر هنا جداول المتوسط ± الانحراف المعياري وفترات الثقة دون أي تغيير في الواجهة."
        />
      ) : (
        <div className="space-y-5">
          {models.map((model) => (
            <article key={model.key} className="rounded-2xl bg-[#f5f7fb] p-4 ring-1 ring-[#e5eaf1]">
              <h4 className="mb-3 text-sm font-extrabold text-navy-900">{model.labelAr}</h4>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="text-right text-[13px] font-bold text-[#64748b]">
                      <th className="pb-2 font-bold">المقياس</th>
                      <th className="pb-2 font-bold">المتوسط ± الانحراف</th>
                      <th className="pb-2 font-bold">فترة الثقة (Bootstrap)</th>
                      <th className="w-[38%] pb-2 font-bold">المتوسط وفترة الثقة بصريًا</th>
                    </tr>
                  </thead>
                  <tbody>
                    {METRIC_KEYS.filter((k) => model.stats[k]).map((key) => {
                      const stat = model.stats[key] as MetricStat;
                      const ci = ciOf(stat);
                      const stdPct = toPercent(stat.std);
                      return (
                        <tr key={key} className="border-t border-[#e5eaf1]">
                          <td className="py-2 font-semibold text-[#172033]">{METRIC_LABELS[key]}</td>
                          <td className="py-2 ltr-num font-bold text-navy-900">
                            {formatPercent(stat.mean)}
                            {stdPct !== null ? ` ± ${stdPct.toFixed(1)}` : ""}
                          </td>
                          <td className="py-2 ltr-num text-[#475569]">
                            {ci ? `${formatPercent(ci[0])} – ${formatPercent(ci[1])}` : "—"}
                          </td>
                          <td className="py-1">
                            <CiErrorBar stat={stat} labelAr={`${model.labelAr} — ${METRIC_LABELS[key]}`} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>
          ))}
          <p className="flex items-start gap-1.5 text-sm leading-relaxed text-[#475569]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">كيف نقرأها؟</strong> النقطة الداكنة هي
              المتوسط عبر الطيات، والشريط الأخضر فترة الثقة. {noteAr || interpretation}
            </span>
          </p>
        </div>
      )}
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Baselines: is the model actually better than simple rules?          */
/* ------------------------------------------------------------------ */

interface BaselineRow {
  key: string;
  labelAr: string;
  isModel: boolean;
  metrics: Partial<Record<MetricKey, number>>;
  noteAr: string | null;
}

function baselineRows(
  data: ModelEvaluationResponse | null,
  horizon: HorizonType
): BaselineRow[] {
  if (!data) return [];
  // Live backend shape: baselines = {note_ar, horizons:{early:{dummy_majority:{...}}}}
  const toList = (raw: unknown): BaselineResult[] => {
    if (Array.isArray(raw)) return raw as BaselineResult[];
    if (!isRecord(raw)) return [];
    const perHorizon = isRecord(raw.horizons) ? raw.horizons[horizon] : raw[horizon];
    const block = isRecord(perHorizon) ? perHorizon : raw;
    return Object.entries(block)
      .filter(([, v]) => isRecord(v) && METRIC_KEYS.some((k) => num((v as Record<string,unknown>)[k]) !== null))
      .map(([key, v]) => ({ ...(v as Record<string, unknown>), key, name: key,
        note_ar: (v as Record<string,unknown>).rule_ar ?? (v as Record<string,unknown>).note_ar } as BaselineResult));
  };
  const horizonList = toList(data.horizons?.[horizon]?.baselines);
  const topList = toList(data.baselines).filter(
    (b) => !b.horizon || String(b.horizon).toLowerCase() === horizon
  );
  const source: BaselineResult[] = horizonList.length > 0 ? horizonList : topList;

  const rows: BaselineRow[] = source.map((item, i) => {
    const record = item as Record<string, unknown>;
    const metrics: Partial<Record<MetricKey, number>> = {};
    for (const key of METRIC_KEYS) {
      const stat = statOf(record, key);
      const mean = stat ? num(stat.mean) : null;
      if (mean !== null) metrics[key] = mean;
    }
    return {
      key: String(item.key ?? item.name ?? `baseline-${i}`),
      labelAr:
        item.label_ar ||
        (item.name ? modelLabelAr(String(item.name).replace(/_/g, " ")) : `خط أساس ${i + 1}`),
      isModel: Boolean(item.is_model),
      metrics,
      noteAr: item.note_ar || item.lift_ar || null,
    };
  });

  // Add the production model (best F1 of this horizon) when the backend
  // sent only the simple rules, so the comparison is always model-vs-rules.
  if (!rows.some((r) => r.isModel)) {
    const evaluated = Object.entries(data.horizons?.[horizon]?.models ?? {})
      .filter(([, m]) => m && typeof m === "object")
      .sort(([, a], [, b]) => (num(b.f1) ?? -1) - (num(a.f1) ?? -1));
    const best = evaluated[0];
    if (best) {
      const [key, model] = best;
      const metrics: Partial<Record<MetricKey, number>> = {};
      for (const metric of METRIC_KEYS) {
        const value = num(model[metric]);
        if (value !== null) metrics[metric] = value;
      }
      rows.unshift({
        key,
        labelAr: model.label_ar || modelLabelAr(key.replace(/_/g, " ")),
        isModel: true,
        metrics,
        noteAr: null,
      });
    }
  }
  return rows;
}

export function BaselinesSection({
  data,
  horizon,
}: {
  data: ModelEvaluationResponse | null;
  horizon: HorizonType;
}) {
  const rows = useMemo(() => baselineRows(data, horizon), [data, horizon]);
  const model = rows.find((r) => r.isModel);
  const rules = rows.filter((r) => !r.isModel);
  const modelF1 = model ? toPercent(model.metrics.f1) : null;
  const bestRule = [...rules].sort(
    (a, b) => (toPercent(b.metrics.f1) ?? -1) - (toPercent(a.metrics.f1) ?? -1)
  )[0];
  const lift =
    modelF1 !== null && bestRule && toPercent(bestRule.metrics.f1) !== null
      ? modelF1 - (toPercent(bestRule.metrics.f1) as number)
      : null;
  const chartRows = [...rows].sort(
    (a, b) => (toPercent(b.metrics.f1) ?? -1) - (toPercent(a.metrics.f1) ?? -1)
  );

  return (
    <SectionShell
      icon={Gauge}
      title="خطوط الأساس"
      intro="قبل الاحتفاء بأي نموذج، نقارنه بقواعد بسيطة لا تحتاج ذكاءً اصطناعيًا: تخمين الأغلبية دائمًا، أو قاعدة الغياب، أو قاعدة درجة الفترة الأولى. قيمة النموذج الحقيقية هي مقدار تفوقه (الرفع) على أفضل قاعدة بسيطة."
    >
      {rules.length === 0 ? (
        <QualityEmpty
          title="خطوط الأساس غير متاحة بعد"
          hint="لم يُرجع الخادم قائمة baselines لهذا الأفق. عند توفرها ستظهر مقارنة النموذج بالقواعد البسيطة ومقدار الرفع فوقها."
        />
      ) : (
        <div className="space-y-5">
          {lift !== null && bestRule && (
            <p
              className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ring-1 ${
                lift > 0
                  ? "bg-teal-50 text-teal-900 ring-teal-100"
                  : "bg-amber-50 text-amber-900 ring-amber-200"
              }`}
            >
              <strong>الرفع فوق أفضل قاعدة بسيطة:</strong> مقياس F1 للنموذج أعلى من
              «{bestRule.labelAr}» بمقدار{" "}
              <span className="ltr-num font-extrabold">
                {lift > 0 ? "+" : ""}
                {lift.toFixed(1)}
              </span>{" "}
              نقطة مئوية.
              {lift <= 0
                ? " هذا يعني أن النموذج لا يضيف قيمة حقيقية فوق القاعدة البسيطة في هذا الأفق، ويجب مراجعته قبل الاعتماد عليه."
                : " أي أن التعقيد الإضافي للنموذج مبرَّر بأداء أفضل فعليًا، لا بمجرد كونه نموذجًا."}
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-right text-[13px] font-bold text-[#64748b]">
                  <th className="pb-2 font-bold">الأسلوب</th>
                  {METRIC_KEYS.map((k) => (
                    <th key={k} className="pb-2 font-bold">{METRIC_LABELS[k]}</th>
                  ))}
                  <th className="pb-2 font-bold">فارق F1 عن النموذج</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const rowF1 = toPercent(row.metrics.f1);
                  const diff =
                    modelF1 !== null && rowF1 !== null && !row.isModel ? rowF1 - modelF1 : null;
                  return (
                    <tr
                      key={row.key}
                      className={`border-t border-[#e5eaf1] ${row.isModel ? "bg-teal-50/60 font-bold" : ""}`}
                    >
                      <td className="py-2.5 font-semibold text-[#172033]">
                        {row.labelAr}
                        {row.isModel && (
                          <span className="ms-2 rounded-full bg-navy-900 px-2 py-0.5 text-[13px] font-extrabold text-white">
                            النموذج
                          </span>
                        )}
                        {row.noteAr && (
                          <span className="block text-[13px] font-semibold text-[#64748b]">
                            {row.noteAr}
                          </span>
                        )}
                      </td>
                      {METRIC_KEYS.map((k) => (
                        <td key={k} className="py-2.5 ltr-num text-navy-900">
                          {formatPercent(row.metrics[k])}
                        </td>
                      ))}
                      <td className="py-2.5 ltr-num font-bold">
                        {row.isModel ? (
                          "—"
                        ) : diff === null ? (
                          "—"
                        ) : (
                          <span className={diff < 0 ? "text-teal-700" : "text-rose-700"}>
                            {diff > 0 ? "+" : ""}
                            {diff.toFixed(1)} نقطة
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div>
            <h4 className="mb-2 text-sm font-extrabold text-navy-900">
              مقارنة مقياس F1 بصريًا
            </h4>
            <ul className="space-y-2.5">
              {chartRows.map((row) => {
                const pct = toPercent(row.metrics.f1);
                return (
                  <li key={row.key} className="flex items-center gap-3 text-sm">
                    <span className="w-44 shrink-0 truncate font-semibold text-[#172033]">
                      {row.labelAr}
                    </span>
                    <span
                      className="h-3 flex-1 overflow-hidden rounded-full bg-[#eef2f7]"
                      role="img"
                      aria-label={`${row.labelAr}: F1 ${pct === null ? "غير متاح" : `${pct.toFixed(1)}%`}`}
                    >
                      <span
                        className={`risk-bar-fill block h-full rounded-full ${
                          row.isModel
                            ? "bg-gradient-to-l from-navy-800 to-teal-600"
                            : "bg-gold-400"
                        }`}
                        style={{ width: `${pct === null ? 0 : Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </span>
                    <span className="w-16 shrink-0 ltr-num font-extrabold text-navy-900">
                      {formatPercent(row.metrics.f1)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Threshold sweep: missed at-risk vs false alarms tradeoff.          */
/* ------------------------------------------------------------------ */

interface SweepData {
  points: ThresholdSweepPoint[];
  production: number | null;
  recommended: [number, number] | null;
  explanationAr: string | null;
}

function extractSweep(
  data: ModelEvaluationResponse | null,
  horizon: HorizonType
): SweepData {
  const empty: SweepData = { points: [], production: null, recommended: null, explanationAr: null };
  if (!data) return empty;
  const rawTop = data.horizons?.[horizon]?.threshold_sweep ?? data.threshold_sweep;
  if (!rawTop) return empty;
  // Live shape: {note_ar, horizons:{early:{rows:[...], recommended_range:[..]}}}
  const raw = !Array.isArray(rawTop) && isRecord(rawTop) && isRecord(rawTop.horizons) && isRecord(rawTop.horizons[horizon])
    ? rawTop.horizons[horizon] : rawTop;
  const block = Array.isArray(raw) ? null : raw;
  let points = (Array.isArray(raw) ? raw : block?.points ?? block?.sweep ?? block?.rows ?? []).filter(
    (p) => p && num(p.threshold) !== null
  );
  const horizonPoints = points.filter(
    (p) => typeof p.horizon === "string" && String(p.horizon).toLowerCase() === horizon
  );
  if (horizonPoints.length > 0) points = horizonPoints;
  points = [...points].sort((a, b) => (a.threshold as number) - (b.threshold as number));

  let recommended: [number, number] | null = null;
  const range = block?.recommended_range;
  if (Array.isArray(range) && num(range[0]) !== null && num(range[1]) !== null) {
    recommended = [Math.min(range[0], range[1]), Math.max(range[0], range[1])];
  } else if (isRecord(range) && num(range.min) !== null && num(range.max) !== null) {
    recommended = [Math.min(range.min as number, range.max as number), Math.max(range.min as number, range.max as number)];
  } else if (num(block?.recommended_min) !== null && num(block?.recommended_max) !== null) {
    recommended = [block?.recommended_min as number, block?.recommended_max as number];
  } else if (points.length > 0) {
    const best = [...points].sort((a, b) => (num(b.f1) ?? -1) - (num(a.f1) ?? -1))[0];
    const t = best.threshold as number;
    recommended = [Math.max(0.3, t - 0.05), Math.min(0.9, t + 0.05)];
  }

  return {
    points,
    production: num(block?.production_threshold),
    recommended,
    explanationAr: block?.explanation_ar || block?.note_ar || null,
  };
}

export function ThresholdSection({
  data,
  horizon,
}: {
  data: ModelEvaluationResponse | null;
  horizon: HorizonType;
}) {
  const sweep = useMemo(() => extractSweep(data, horizon), [data, horizon]);
  const [threshold, setThreshold] = useState(0.5);

  useEffect(() => {
    setThreshold(
      Math.min(0.9, Math.max(0.3, sweep.production ?? sweep.recommended?.[0] ?? 0.5))
    );
    // Reset only when the horizon/data identity changes, not on slider moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horizon, sweep.points.length]);

  const point = useMemo(() => {
    if (sweep.points.length === 0) return null;
    return [...sweep.points].sort(
      (a, b) =>
        Math.abs((a.threshold as number) - threshold) -
        Math.abs((b.threshold as number) - threshold)
    )[0];
  }, [sweep.points, threshold]);

  const missed = point
    ? num(point.fn) ?? num(point.missed_at_risk) ?? num(point.missed)
    : null;
  const falseAlarms = point ? num(point.fp) ?? num(point.false_alarms) : null;
  const flagged = point
    ? num(point.flagged_count) ??
      num(point.flagged) ??
      (num(point.tp) !== null && num(point.fp) !== null
        ? (point.tp as number) + (point.fp as number)
        : null)
    : null;

  const tradeoffAr =
    point?.explanation_ar ||
    sweep.explanationAr ||
    (threshold <= 0.45
      ? "عتبة منخفضة: نلتقط معظم المتعثرين مبكرًا (استدعاء مرتفع) لكن بإنذارات زائفة أكثر تستهلك وقت المرشد ومتابعة طلاب بخير."
      : threshold >= 0.65
        ? "عتبة مرتفعة: إنذارات أقل وأدق (ضبط مرتفع)، لكن طلابًا متعثرين أكثر يفوتوننا دون إنذار — وهو الخطر التربوي الأكبر."
        : "عتبة متوسطة: توازن بين التقاط المتعثرين وتقليل الإنذارات الزائفة، وغالبًا قربها يبلغ مقياس F1 ذروته.");

  // Mini chart geometry (threshold 0.30–0.90 × metric 0–100%).
  const W = 560;
  const H = 200;
  const PAD = 36;
  const sx = (t: number) => PAD + ((t - 0.3) / 0.6) * (W - PAD * 2);
  const sy = (pct: number) => H - PAD - (pct / 100) * (H - PAD * 2);
  const line = (key: "precision" | "recall" | "f1") =>
    sweep.points
      .filter((p) => num(p[key]) !== null)
      .map((p) => `${sx(p.threshold as number).toFixed(1)},${sy(toPercent(p[key]) ?? 0).toFixed(1)}`)
      .join(" ");

  return (
    <SectionShell
      icon={SlidersHorizontal}
      title="تحليل العتبة"
      intro="عتبة الإنذار هي الاحتمال الذي عنده نقول «هذا الطالب معرّض للتعثر». حرّك المنزلق لترى المقايضة الحقيقية على بيانات الاختبار: كلما خفضنا العتبة فاتنا متعثرون أقل لكن زادت الإنذارات الزائفة، والعكس صحيح."
    >
      {sweep.points.length === 0 || !point ? (
        <QualityEmpty
          title="بيانات مسح العتبة غير متاحة بعد"
          hint="لم يُرجع الخادم كتلة threshold_sweep لهذا الأفق. عند توفرها سيعمل المنزلق التفاعلي هنا على أعداد حقيقية من مجموعة الاختبار."
        />
      ) : (
        <div className="space-y-5">
          <div>
            <label
              htmlFor="threshold-slider"
              className="mb-2 flex flex-wrap items-baseline gap-2 text-sm font-extrabold text-navy-900"
            >
              عتبة الإنذار التجريبية:
              <span className="ltr-num text-lg">{threshold.toFixed(2)}</span>
              {sweep.recommended && (
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[13px] font-extrabold text-teal-700 ring-1 ring-teal-100">
                  النطاق الموصى به:{" "}
                  <span className="ltr-num">
                    {sweep.recommended[0].toFixed(2)} – {sweep.recommended[1].toFixed(2)}
                  </span>
                </span>
              )}
              {sweep.production !== null && (
                <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-[13px] font-extrabold text-navy-800 ring-1 ring-navy-100">
                  عتبة الإنتاج الحالية: <span className="ltr-num">{sweep.production.toFixed(2)}</span>
                </span>
              )}
            </label>
            <input
              id="threshold-slider"
              type="range"
              min={0.3}
              max={0.9}
              step={0.01}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              aria-label="عتبة الإنذار التجريبية من 0.30 إلى 0.90"
              className="w-full accent-teal-600"
            />
            <div className="flex justify-between text-[13px] font-bold text-[#64748b]">
              <span>0.30 — إنذار أبكر وأوسع</span>
              <span className="ltr-num">0.60</span>
              <span>0.90 — إنذار أضيق وأدق</span>
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              هذا تحليل استكشافي فقط: تحريك المنزلق لا يغيّر عتبة الإنتاج ولا تصنيف أي
              طالب في النظام.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <div className="rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-200">
              <p className="text-2xl font-extrabold text-rose-800 ltr-num">{missed ?? "—"}</p>
              <p className="mt-1 text-xs font-bold text-rose-800">
                متعثر فاتنا دون إنذار (سلبي خاطئ)
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
              <p className="text-2xl font-extrabold text-amber-800 ltr-num">{falseAlarms ?? "—"}</p>
              <p className="mt-1 text-xs font-bold text-amber-800">
                إنذار زائف (إيجابي خاطئ)
              </p>
            </div>
            <div className="rounded-2xl bg-navy-50 p-4 ring-1 ring-navy-100">
              <p className="text-2xl font-extrabold text-navy-900 ltr-num">{flagged ?? "—"}</p>
              <p className="mt-1 text-xs font-bold text-navy-800">
                إجمالي من سيصلهم إنذار عند هذه العتبة
              </p>
            </div>
            {(
              [
                ["precision", "الضبط (Precision)"],
                ["recall", "الاستدعاء (Recall)"],
                ["f1", "مقياس F1"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="rounded-2xl bg-[#f5f7fb] p-4 ring-1 ring-[#e5eaf1]">
                <p className="text-2xl font-extrabold text-navy-900 ltr-num">
                  {formatPercent(point[key])}
                </p>
                <p className="mt-1 text-xs font-bold text-[#64748b]">{label}</p>
              </div>
            ))}
          </div>

          <div dir="ltr" className="flex justify-center">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full max-w-2xl"
              role="img"
              aria-label="منحنيات الضبط والاستدعاء ومقياس F1 مقابل عتبة الإنذار"
            >
              {[0, 25, 50, 75, 100].map((v) => (
                <g key={v}>
                  <line x1={sx(0.3)} y1={sy(v)} x2={sx(0.9)} y2={sy(v)} stroke="#e5eaf1" />
                  <text x={PAD - 6} y={sy(v) + 3} textAnchor="end" fontSize="13" fill="#64748b">
                    {v}%
                  </text>
                </g>
              ))}
              {[0.3, 0.45, 0.6, 0.75, 0.9].map((t) => (
                <text key={t} x={sx(t)} y={H - PAD + 16} textAnchor="middle" fontSize="13" fill="#64748b">
                  {t.toFixed(2)}
                </text>
              ))}
              {sweep.recommended && (
                <rect
                  x={sx(Math.max(0.3, sweep.recommended[0]))}
                  y={sy(100)}
                  width={Math.max(0, sx(Math.min(0.9, sweep.recommended[1])) - sx(Math.max(0.3, sweep.recommended[0])))}
                  height={sy(0) - sy(100)}
                  fill="#18A6A0"
                  opacity="0.10"
                />
              )}
              <polyline points={line("precision")} fill="none" stroke="#2867C7" strokeWidth="2.5" />
              <polyline points={line("recall")} fill="none" stroke="#e11d48" strokeWidth="2.5" />
              <polyline points={line("f1")} fill="none" stroke="#18A6A0" strokeWidth="2.5" strokeDasharray="6 3" />
              <line
                x1={sx(threshold)}
                y1={sy(0)}
                x2={sx(threshold)}
                y2={sy(100)}
                stroke="#F3B544"
                strokeWidth="2.5"
              />
            </svg>
          </div>
          <p className="text-center text-[13px] font-semibold text-[#64748b]">
            <span className="font-extrabold text-navy-600">— الضبط</span>{" "}
            <span className="font-extrabold text-rose-600">— الاستدعاء</span>{" "}
            <span className="font-extrabold text-teal-700">- - F1</span>{" "}
            <span className="font-extrabold text-gold-500">| العتبة المختارة</span>
            {sweep.recommended ? " · المنطقة المظللة: النطاق الموصى به" : ""}
          </p>

          <p className="flex items-start gap-1.5 text-sm leading-relaxed text-[#475569]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">المقايضة عند هذه العتبة:</strong>{" "}
              {tradeoffAr}
              {missed !== null && falseAlarms !== null
                ? ` بالأعداد: نفوّت ${missed} متعثرًا مقابل ${falseAlarms} إنذارًا زائفًا في مجموعة الاختبار.`
                : ""}
            </span>
          </p>
        </div>
      )}
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Data drift: PSI per feature, cohort vs reference distribution.     */
/* ------------------------------------------------------------------ */

function psiTone(psi: number | null): { bar: string; pill: string; fallbackAr: string } {
  if (psi === null)
    return { bar: "bg-[#cbd5e1]", pill: "bg-[#f5f7fb] text-[#64748b] ring-[#e5eaf1]", fallbackAr: "غير محسوب" };
  if (psi < 0.1)
    return { bar: "bg-teal-600", pill: "bg-teal-50 text-teal-700 ring-teal-100", fallbackAr: "مستقر" };
  if (psi < 0.25)
    return { bar: "bg-amber-500", pill: "bg-amber-50 text-amber-800 ring-amber-200", fallbackAr: "انحراف متوسط — راقب" };
  return { bar: "bg-rose-600", pill: "bg-rose-50 text-rose-700 ring-rose-200", fallbackAr: "انحراف كبير — راجع النموذج" };
}

export function DriftSection() {
  const [data, setData] = useState<ModelDriftResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await apiClient.getModelDrift());
    } catch (err) {
      setError(errorTextAr(err, "تعذر جلب فحص انحراف البيانات من الخادم."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const features = [...(data?.features ?? [])].sort(
    (a, b) => (num(b.psi) ?? -1) - (num(a.psi) ?? -1)
  );
  const scale = Math.max(0.5, ...features.map((f) => num(f.psi) ?? 0));
  const unavailable = data !== null && (data.available === false || features.length === 0);

  return (
    <SectionShell
      icon={Waves}
      title="انحراف البيانات"
      intro="هل ما زالت بيانات طلاب اليوم تشبه البيانات التي تدرّب عليها النموذج؟ مؤشر PSI يقارن توزيع كل متغير في الدفعة الحالية بالتوزيع المرجعي: أقل من 0.10 مستقر، وبين 0.10 و0.25 انحراف يستحق المراقبة، وفوق 0.25 انحراف كبير قد يضعف الثقة بالتنبؤات."
      action={<RefreshButton onClick={() => void load()} busy={loading} />}
    >
      {loading ? (
        <QualityLoading label="جارٍ فحص انحراف البيانات…" />
      ) : error ? (
        <QualityError message={error} onRetry={() => void load()} />
      ) : unavailable ? (
        <QualityEmpty
          title="فحص الانحراف غير متاح بعد"
          hint={
            data?.message_ar ||
            data?.caveat_ar ||
            "لا توجد دفعة حالية كافية أو توزيع مرجعي محفوظ للمقارنة بعد. سيظهر الفحص هنا تلقائيًا عند توفر البيانات."
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-semibold text-[#64748b]">
            حجم الدفعة الحالية:{" "}
            <span className="ltr-num font-bold text-navy-900">{data?.cohort_n ?? "—"}</span>
            {" · "}حجم المرجع:{" "}
            <span className="ltr-num font-bold text-navy-900">{data?.reference_n ?? "—"}</span>
          </p>
          <ul className="space-y-3">
            {features.map((feature, i) => {
              const psi = num(feature.psi);
              const tone = psiTone(psi);
              const label = feature.label_ar || feature.feature || `متغير ${i + 1}`;
              return (
                <li key={`${feature.feature ?? label}-${i}`}>
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-bold text-[#172033]">{label}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-extrabold ring-1 ${tone.pill}`}>
                      {feature.status_ar || tone.fallbackAr}
                    </span>
                    <span className="ms-auto font-extrabold text-navy-900 ltr-num">
                      PSI {psi === null ? "—" : psi.toFixed(3)}
                    </span>
                  </div>
                  <div
                    className="relative h-3 w-full overflow-hidden rounded-full bg-[#eef2f7]"
                    role="img"
                    aria-label={`${label}: PSI ${psi === null ? "غير محسوب" : psi.toFixed(3)} — ${feature.status_ar || tone.fallbackAr}`}
                  >
                    <div
                      className={`risk-bar-fill h-full rounded-full ${tone.bar}`}
                      style={{ width: `${psi === null ? 0 : Math.min(100, (psi / scale) * 100)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex justify-between text-[13px] font-bold text-[#64748b]">
            <span>0 — لا انحراف</span>
            <span className="ltr-num">0.10</span>
            <span className="ltr-num">0.25</span>
            <span className="ltr-num">{scale.toFixed(2)}</span>
          </div>
          {data?.verdict_ar && (
            <p className="rounded-2xl bg-navy-50 px-4 py-3 text-sm leading-relaxed text-navy-900 ring-1 ring-navy-100">
              <strong>الحكم الإجمالي:</strong> {data.verdict_ar}
            </p>
          )}
          {data?.caveat_ar && (
            <p className="flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-[#64748b]">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {data.caveat_ar}
            </p>
          )}
        </div>
      )}
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Publication workbook + generated abstract (admin-gated).            */
/* ------------------------------------------------------------------ */

function keywordsList(value: string[] | string | null | undefined): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string")
    return value.split(/[,،;]/).map((s) => s.trim()).filter(Boolean);
  return [];
}

function CopyButton({ text, labelAr }: { text: string; labelAr: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="inline-flex items-center gap-1.5 rounded-btn border border-[#e5eaf1] bg-white px-3 py-1.5 text-xs font-extrabold text-navy-900 hover:border-teal-600 hover:text-teal-700"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-teal-600" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {copied ? "تم النسخ" : labelAr}
    </button>
  );
}

export function PublicationSection({ isAdmin }: { isAdmin: boolean }) {
  const [busy, setBusy] = useState<"workbook" | "abstract" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [abstract, setAbstract] = useState<AbstractResponse | null>(null);

  const downloadWorkbook = async () => {
    setBusy("workbook");
    setError(null);
    setInfo(null);
    try {
      const { blob, filename } = await apiClient.exportPublication();
      downloadBlobFile(blob, filename);
      setInfo(`تم تنزيل مصنف النشر: ${filename}`);
    } catch (err) {
      setError(errorTextAr(err, "تعذر إنشاء مصنف النشر من الخادم."));
    } finally {
      setBusy(null);
    }
  };

  const generateAbstract = async () => {
    setBusy("abstract");
    setError(null);
    setInfo(null);
    try {
      setAbstract(await apiClient.generateAbstract());
    } catch (err) {
      setError(errorTextAr(err, "تعذر توليد الملخص البحثي من الخادم."));
    } finally {
      setBusy(null);
    }
  };

  const numbers = abstract?.numbers && isRecord(abstract.numbers)
    ? Object.entries(abstract.numbers).filter(
        ([, v]) => v === null || ["string", "number", "boolean"].includes(typeof v)
      )
    : [];

  return (
    <SectionShell
      icon={BookOpenText}
      title="النشر والملخص البحثي"
      intro="مصنف نشر جاهز للكتابة البحثية (جداول التقييم والتحقق المتقاطع وخطوط الأساس بصيغة جداول)، وملخص بحثي مولّد من أرقام التقييم الفعلية بالعربية والإنجليزية مع الكلمات المفتاحية. راجع الأرقام دائمًا قبل الإرسال لأي جهة نشر."
    >
      {!isAdmin ? (
        <QualityEmpty
          title="هذا القسم لإدارة المدرسة فقط"
          hint="تنزيل مصنف النشر وتوليد الملخص البحثي مقصوران على حساب الإدارة، مثل التصدير البحثي في الإعدادات، ويُسجَّلان في سجل التدقيق."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void downloadWorkbook()}
              className="btn-primary px-5 py-2.5 text-sm font-extrabold disabled:opacity-60"
            >
              <FileSpreadsheet className="ml-1 inline h-4 w-4" aria-hidden />
              {busy === "workbook" ? "جارٍ إنشاء المصنف…" : "تنزيل مصنف النشر"}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void generateAbstract()}
              className="rounded-btn border border-[#e5eaf1] bg-white px-5 py-2.5 text-sm font-extrabold text-navy-900 transition hover:border-teal-600 hover:text-teal-700 disabled:opacity-60"
            >
              <BookOpenText className="ml-1 inline h-4 w-4" aria-hidden />
              {busy === "abstract" ? "جارٍ توليد الملخص…" : "توليد الملخص البحثي"}
            </button>
          </div>

          {error && (
            <div role="alert" className="rounded-btn border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
              {error}
            </div>
          )}
          {info && (
            <p role="status" className="rounded-btn bg-[#e6f7f1] px-4 py-3 text-sm font-bold text-emerald-900 ring-1 ring-emerald-200">
              {info}
            </p>
          )}

          {abstract && (
            <div className="space-y-4">
              {abstract.abstract_ar && (
                <article className="rounded-2xl bg-[#f5f7fb] p-4 ring-1 ring-[#e5eaf1]">
                  <header className="mb-2 flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-extrabold text-navy-900">الملخص بالعربية</h4>
                    <span className="ms-auto">
                      <CopyButton text={abstract.abstract_ar} labelAr="نسخ الملخص العربي" />
                    </span>
                  </header>
                  <p className="text-sm leading-loose text-[#334155]">{abstract.abstract_ar}</p>
                  {keywordsList(abstract.keywords_ar).length > 0 && (
                    <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                      <strong className="text-navy-900">الكلمات المفتاحية:</strong>
                      {keywordsList(abstract.keywords_ar).map((k) => (
                        <span key={k} className="rounded-full bg-white px-2.5 py-0.5 font-bold text-navy-800 ring-1 ring-[#e5eaf1]">
                          {k}
                        </span>
                      ))}
                    </p>
                  )}
                </article>
              )}
              {abstract.abstract_en && (
                <article className="rounded-2xl bg-[#f5f7fb] p-4 ring-1 ring-[#e5eaf1]" dir="ltr">
                  <header className="mb-2 flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-extrabold text-navy-900">Abstract (English)</h4>
                    <span className="ms-auto">
                      <CopyButton text={abstract.abstract_en} labelAr="Copy abstract" />
                    </span>
                  </header>
                  <p className="text-sm leading-loose text-[#334155]">{abstract.abstract_en}</p>
                  {keywordsList(abstract.keywords_en).length > 0 && (
                    <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                      <strong className="text-navy-900">Keywords:</strong>
                      {keywordsList(abstract.keywords_en).map((k) => (
                        <span key={k} className="rounded-full bg-white px-2.5 py-0.5 font-bold text-navy-800 ring-1 ring-[#e5eaf1]">
                          {k}
                        </span>
                      ))}
                    </p>
                  )}
                </article>
              )}
              {!abstract.abstract_ar && !abstract.abstract_en && (
                <QualityEmpty
                  title="لم يُرجع الخادم نص ملخص"
                  hint="وصلت الاستجابة دون abstract_ar أو abstract_en. حاول مرة أخرى بعد اكتمال تقييم النموذج على الخادم."
                />
              )}
              {numbers.length > 0 && (
                <div>
                  <h4 className="mb-2 text-sm font-extrabold text-navy-900">
                    الأرقام التي بُني عليها الملخص
                  </h4>
                  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {numbers.map(([key, value]) => (
                      <div key={key} className="rounded-btn bg-[#f5f7fb] px-3 py-2 ring-1 ring-[#e5eaf1]">
                        <dt className="text-[13px] font-bold text-[#64748b]">{dataKeyLabelAr(key)}</dt>
                        <dd className="truncate text-sm font-extrabold text-navy-900">
                          {summaryValueAr(key, value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </SectionShell>
  );
}
