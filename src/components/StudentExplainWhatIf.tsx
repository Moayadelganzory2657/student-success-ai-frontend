import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  FlaskConical,
  Info,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { apiClient } from "../api/client";
import { QualityEmpty, QualityError, QualityLoading, errorTextAr } from "./QualitySections";
import { studentPayload } from "../lib/cohortPayload";
import { WHAT_IF_DEFS, formatPercent, type WhatIfKey } from "../lib/features";
import { featureLabelAr, riskLabelAr, valueLabelAr } from "../lib/arabic";
import type {
  CohortStudentItem,
  ExplainResponse,
  HorizonType,
} from "../types/api";

/**
 * «أهم أسباب الخطورة» (local explanation from /predict/explain) +
 * what-if simulator (live /predict/single, debounced, never saved).
 * Staff only — the parent profile does not render this.
 */

function isRaising(direction: string | null | undefined, contribution?: number | null): boolean {
  const d = String(direction ?? "").toLowerCase();
  if (d.includes("protect") || d.includes("lower") || d.includes("down") || d.includes("حماية") || d.includes("يخفض"))
    return false;
  if (d.includes("increas") || d.includes("raise") || d.includes("up") || d.includes("يرفع"))
    return true;
  return (contribution ?? 0) >= 0;
}

type SliderValues = Record<WhatIfKey, number>;

function initialSliders(student: CohortStudentItem, payload: Record<string, unknown>): SliderValues {
  const fromPayload = (key: WhatIfKey): number | null => {
    const v = payload[key];
    return typeof v === "number" && !Number.isNaN(v) ? v : null;
  };
  const values = {} as SliderValues;
  for (const def of WHAT_IF_DEFS) {
    const key = def.key as WhatIfKey;
    const known =
      fromPayload(key) ??
      (key === "absences" ? student.absences : null) ??
      (key === "studytime" ? student.studytime : null) ??
      (key === "G1" ? student.G1 : null) ??
      (key === "failures" ? student.failures : null);
    const raw = known ?? def.defaultValue ?? def.min ?? 0;
    values[key] = Math.min(def.max ?? raw, Math.max(def.min ?? raw, Math.round(raw)));
  }
  return values;
}

export function StudentExplainWhatIf({
  student,
  horizon,
}: {
  student: CohortStudentItem;
  horizon: HorizonType;
}) {
  const payload = useMemo(() => studentPayload(student), [student]);

  /* ---- explanation drivers ---- */
  const [explain, setExplain] = useState<ExplainResponse | null>(null);
  const [explainLoading, setExplainLoading] = useState(true);
  const [explainError, setExplainError] = useState<string | null>(null);

  const loadExplain = useCallback(async () => {
    setExplainLoading(true);
    setExplainError(null);
    try {
      setExplain(await apiClient.explainPrediction(horizon, payload));
    } catch (err) {
      setExplainError(errorTextAr(err, "تعذر جلب تفسير الخطورة من الخادم."));
    } finally {
      setExplainLoading(false);
    }
  }, [horizon, payload]);

  useEffect(() => {
    void loadExplain();
  }, [loadExplain]);

  const drivers = [...(explain?.drivers ?? [])]
    .filter((d) => d && d.feature)
    .sort(
      (a, b) =>
        Math.abs(b.magnitude ?? b.contribution ?? 0) -
        Math.abs(a.magnitude ?? a.contribution ?? 0)
    )
    .slice(0, 8);
  const maxMagnitude = Math.max(
    ...drivers.map((d) => Math.abs(d.magnitude ?? d.contribution ?? 0)),
    0.0001
  );

  /* ---- what-if simulator ---- */
  const baseline = useMemo(() => initialSliders(student, payload), [student, payload]);
  const [sliders, setSliders] = useState<SliderValues>(baseline);
  const [simRisk, setSimRisk] = useState<number | null>(null);
  const [simLevel, setSimLevel] = useState<string | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const seqRef = useRef(0);
  const dirty = WHAT_IF_DEFS.some((d) => sliders[d.key as WhatIfKey] !== baseline[d.key as WhatIfKey]);

  useEffect(() => {
    setSliders(baseline);
    setSimRisk(null);
    setSimLevel(null);
    setSimError(null);
  }, [baseline]);

  useEffect(() => {
    if (!dirty) {
      setSimRisk(null);
      setSimLevel(null);
      setSimError(null);
      setSimLoading(false);
      return;
    }
    const seq = ++seqRef.current;
    setSimLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const simulated: Record<string, unknown> = { ...payload, ...sliders };
        const res = await apiClient.predictSingle(horizon, simulated);
        if (seqRef.current !== seq) return; // stale response
        setSimRisk(
          typeof res.risk_percent === "number"
            ? res.risk_percent
            : typeof res.risk_probability === "number"
              ? res.risk_probability * 100
              : null
        );
        setSimLevel(res.risk_level ?? null);
        setSimError(null);
      } catch (err) {
        if (seqRef.current !== seq) return;
        setSimError(errorTextAr(err, "تعذر تنفيذ المحاكاة من الخادم."));
      } finally {
        if (seqRef.current === seq) setSimLoading(false);
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [sliders, dirty, horizon, payload]);

  const beforeRisk = student.risk_percent;
  const delta = simRisk !== null ? simRisk - beforeRisk : null;

  const applyPreset = (patch: Partial<SliderValues>) =>
    setSliders((prev) => {
      const next = { ...prev, ...patch };
      for (const def of WHAT_IF_DEFS) {
        const key = def.key as WhatIfKey;
        next[key] = Math.min(def.max ?? next[key], Math.max(def.min ?? next[key], Math.round(next[key])));
      }
      return next;
    });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Drivers */}
      <section data-tour="explain" className="editorial-card p-5" aria-label="أهم أسباب الخطورة">
        <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
          <Sparkles className="h-5 w-5 text-ai-500" aria-hidden /> أهم أسباب الخطورة لهذا
          الطالب
        </h3>
        <p className="mb-4 text-sm leading-relaxed text-[#64748b]">
          العوامل الأكثر تأثيرًا في مؤشر خطورة هذا الطالب تحديدًا
          {explain?.method_ar ? <> — طريقة التفسير: {explain.method_ar}</> : null}. الأحمر
          يرفع الخطورة، والأخضر المزرقّ يخفضها، وطول الشريط يعكس قوة التأثير النسبية.
          التفسير يصف النموذج لا يثبت سببًا واقعيًا.
        </p>

        {explainLoading ? (
          <QualityLoading label="جارٍ تفسير مؤشر الخطورة…" />
        ) : explainError ? (
          <QualityError message={explainError} onRetry={() => void loadExplain()} />
        ) : drivers.length === 0 ? (
          <QualityEmpty
            title="لا توجد عوامل مفسِّرة متاحة"
            hint="لم يُرجع الخادم عوامل لهذا الطالب. جرّب تحديث الصفحة أو راجع عوامل الخطر العامة في الأعلى."
          />
        ) : (
          <>
            {typeof explain?.risk_probability === "number" && (
              <p className="mb-3 text-sm font-bold text-navy-900">
                مؤشر الخطورة المفسَّر:{" "}
                <span className="ltr-num">{formatPercent(explain.risk_probability)}</span>
                {explain.risk_level_ar ? <> ({explain.risk_level_ar})</> : null}
              </p>
            )}
            <ul className="space-y-3">
              {drivers.map((driver) => {
                const raising = isRaising(driver.direction, driver.contribution);
                const magnitude = Math.abs(driver.magnitude ?? driver.contribution ?? 0);
                const width = Math.min(100, Math.max(6, (magnitude / maxMagnitude) * 100));
                return (
                  <li key={driver.feature}>
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
                      {raising ? (
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-rose-600" aria-hidden />
                      ) : (
                        <ArrowDownRight className="h-4 w-4 shrink-0 text-teal-600" aria-hidden />
                      )}
                      <span className="font-bold text-[#172033]">
                        {driver.label_ar || featureLabelAr(driver.feature)}
                      </span>
                      <span className="rounded-full bg-[#f5f7fb] px-2 py-0.5 text-[11px] font-bold text-[#475569] ring-1 ring-[#e5eaf1]">
                        القيمة الحالية: {valueLabelAr(driver.value)}
                      </span>
                      <span
                        className={`ms-auto text-xs font-extrabold ${
                          raising ? "text-rose-700" : "text-teal-700"
                        }`}
                      >
                        {raising ? "يرفع الخطورة" : "يخفض الخطورة"}
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full bg-[#eef2f7]"
                      role="img"
                      aria-label={`${driver.label_ar || featureLabelAr(driver.feature)}: ${raising ? "يرفع" : "يخفض"} الخطورة بقوة نسبية ${Math.round(width)}%`}
                    >
                      <div
                        className={`risk-bar-fill h-full rounded-full ${
                          raising ? "bg-rose-500" : "bg-teal-600"
                        }`}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {/* What-if simulator */}
      <section data-tour="whatif" className="editorial-card p-5" aria-label="محاكاة ماذا لو">
        <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
          <FlaskConical className="h-5 w-5 text-teal-600" aria-hidden /> محاكاة «ماذا لو؟»
        </h3>
        <p className="mb-4 flex items-start gap-1.5 text-sm leading-relaxed text-[#64748b]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            حرّك المنزلقات لترى كيف يتغير مؤشر الخطورة لو تغيّرت ظروف الطالب.{" "}
            <strong className="text-navy-900">محاكاة فقط لا تُحفظ</strong> ولا تعدّل
            بيانات الطالب ولا خطته.
          </span>
        </p>

        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset({ absences: Math.floor(baseline.absences / 2) })}
            className="rounded-full border border-[#e5eaf1] bg-white px-3.5 py-1.5 text-xs font-extrabold text-navy-800 transition hover:border-teal-600 hover:text-teal-700"
          >
            تقليل الغياب للنصف
          </button>
          <button
            type="button"
            onClick={() => applyPreset({ studytime: baseline.studytime + 1 })}
            className="rounded-full border border-[#e5eaf1] bg-white px-3.5 py-1.5 text-xs font-extrabold text-navy-800 transition hover:border-teal-600 hover:text-teal-700"
          >
            زيادة المذاكرة
          </button>
          <button
            type="button"
            onClick={() => applyPreset({ G1: baseline.G1 + 3 })}
            className="rounded-full border border-[#e5eaf1] bg-white px-3.5 py-1.5 text-xs font-extrabold text-navy-800 transition hover:border-teal-600 hover:text-teal-700"
          >
            تحسين درجة الفترة الأولى
          </button>
          <button
            type="button"
            onClick={() => setSliders(baseline)}
            disabled={!dirty}
            className="inline-flex items-center gap-1 rounded-full border border-[#e5eaf1] bg-white px-3.5 py-1.5 text-xs font-extrabold text-navy-800 transition hover:border-rose-300 hover:text-rose-700 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> إعادة تعيين
          </button>
        </div>

        <div className="space-y-4">
          {WHAT_IF_DEFS.map((def) => {
            const key = def.key as WhatIfKey;
            const changed = sliders[key] !== baseline[key];
            return (
              <div key={key}>
                <label
                  htmlFor={`whatif-${key}`}
                  className="mb-1 flex items-center gap-2 text-sm font-bold text-[#172033]"
                >
                  {def.labelAr}
                  <span className="text-[11px] font-semibold text-[#64748b]">({def.rangeAr})</span>
                  <span
                    className={`ms-auto rounded-full px-2.5 py-0.5 text-xs font-extrabold ring-1 ltr-num ${
                      changed
                        ? "bg-gold-400/20 text-[#92600a] ring-gold-400/50"
                        : "bg-[#f5f7fb] text-navy-900 ring-[#e5eaf1]"
                    }`}
                  >
                    {sliders[key]}
                    {changed ? ` (كان ${baseline[key]})` : ""}
                  </span>
                </label>
                <input
                  id={`whatif-${key}`}
                  type="range"
                  min={def.min}
                  max={def.max}
                  step={def.step ?? 1}
                  value={sliders[key]}
                  onChange={(e) =>
                    setSliders((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  aria-label={def.labelAr}
                  className="w-full accent-teal-600"
                />
              </div>
            );
          })}
        </div>

        <div className="mt-5 rounded-2xl bg-navy-900 p-4 text-white" aria-live="polite">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-[11px] font-bold text-navy-100">الخطورة الحالية</p>
              <p className="text-xl font-extrabold ltr-num">{beforeRisk.toFixed(1)}%</p>
            </div>
            <span className="text-navy-100" aria-hidden>←</span>
            <div>
              <p className="text-[11px] font-bold text-navy-100">بعد المحاكاة</p>
              <p className="text-xl font-extrabold ltr-num">
                {simLoading
                  ? "…"
                  : simRisk !== null
                    ? `${simRisk.toFixed(1)}%`
                    : `${beforeRisk.toFixed(1)}%`}
              </p>
            </div>
            {delta !== null && !simLoading && (
              <span
                className={`ms-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${
                  delta < -0.05
                    ? "bg-teal-600/25 text-teal-100 ring-teal-400/50"
                    : delta > 0.05
                      ? "bg-rose-500/25 text-rose-100 ring-rose-400/50"
                      : "bg-white/10 text-white ring-white/25"
                }`}
              >
                {delta < -0.05 ? (
                  <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />
                ) : delta > 0.05 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                ) : null}
                <span className="ltr-num">
                  {delta > 0 ? "+" : ""}
                  {delta.toFixed(1)}
                </span>
                نقطة{simLevel ? ` · خطورة ${riskLabelAr(simLevel)}` : ""}
              </span>
            )}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-navy-100">
            {dirty
              ? "النتيجة تقدير النموذج لسيناريو افتراضي، وليست وعدًا بنتيجة واقعية."
              : "حرّك أي منزلق أو اختر سيناريو جاهزًا لبدء المحاكاة."}
          </p>
          {simError && (
            <p role="alert" className="mt-2 rounded-btn bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-100">
              {simError}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
