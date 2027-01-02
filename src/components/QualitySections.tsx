import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Info,
  Minus,
  RefreshCw,
  Scale,
  TrendingDown,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { cohortPayloads } from "../lib/cohortPayload";
import { formatPercent, toPercent } from "../lib/features";
import { monthLabelAr, valueLabelAr } from "../lib/arabic";
import type {
  CohortStudentItem,
  FairnessResponse,
  InterventionImpactResponse,
} from "../types/api";

/* Shared loading / error / empty states for the quality & research pages. */

export function QualityLoading({ label = "جارٍ التحميل من الخادم…" }: { label?: string }) {
  return (
    <div className="space-y-3" role="status" aria-live="polite">
      <div className="skeleton h-24 w-full" />
      <div className="skeleton h-24 w-full" />
      <p className="text-center text-sm font-semibold text-[#64748b]">{label}</p>
    </div>
  );
}

export function QualityError({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm leading-relaxed text-rose-800"
    >
      <p className="flex items-center gap-2 font-extrabold">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> تعذر جلب البيانات
      </p>
      <p className="mt-1">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex items-center gap-1.5 rounded-btn bg-white px-3.5 py-2 text-xs font-extrabold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden /> إعادة المحاولة
        </button>
      )}
    </div>
  );
}

export function QualityEmpty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-[#f5f7fb] px-4 py-6 text-center ring-1 ring-[#e5eaf1]">
      <Info className="mx-auto h-5 w-5 text-[#64748b]" aria-hidden />
      <p className="mt-2 text-sm font-extrabold text-navy-900">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-xl text-sm leading-relaxed text-[#64748b]">{hint}</p>}
    </div>
  );
}

export function errorTextAr(err: unknown, fallback: string): string {
  return err instanceof APIClientError ? err.messageAr : fallback;
}

/* ------------------------------------------------------------------ */
/* Fairness audit: high-risk rate per demographic category.            */
/* ------------------------------------------------------------------ */

export function FairnessSection({ cohortStudents }: { cohortStudents: CohortStudentItem[] }) {
  const [data, setData] = useState<FairnessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const cohortRef = useRef(cohortStudents);
  cohortRef.current = cohortStudents;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cohort = cohortRef.current;
      setData(
        await apiClient.modelFairness(
          cohort.length > 0 ? cohortPayloads(cohort) : undefined
        )
      );
    } catch (err) {
      setError(errorTextAr(err, "تعذر تنفيذ فحص العدالة من الخادم."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = (data?.groups ?? []).filter((g) => (g.categories ?? []).length > 0);

  return (
    <section className="editorial-card p-5" aria-label="فحص عدالة النموذج">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-navy-900">
          <Scale className="h-5 w-5 text-teal-600" aria-hidden /> فحص العدالة بين الفئات
        </h3>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="ms-auto inline-flex items-center gap-1.5 rounded-btn border border-[#e5eaf1] bg-white px-3 py-1.5 text-xs font-extrabold text-navy-900 hover:border-teal-600 hover:text-teal-700 disabled:opacity-60"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden /> تحديث الفحص
        </button>
      </div>
      <p className="mb-4 text-sm leading-relaxed text-[#64748b]">
        نسبة الطلاب المصنَّفين «خطورة عالية» داخل كل فئة ديموغرافية. الفروق الكبيرة
        لا تعني بالضرورة تمييزًا — قد تعكس فروقًا حقيقية في الغياب أو الدرجات — لكنها
        تستحق المراجعة قبل أي قرار. الفئات الصغيرة العدد تُقرأ بحذر شديد.
        {data?.source_ar ? <> مصدر الفحص: {data.source_ar}</> : null}
        {typeof data?.n === "number" ? (
          <>
            {" "}
            (عدد الطلاب: <span className="ltr-num font-bold">{data.n}</span>)
          </>
        ) : null}
      </p>

      {loading ? (
        <QualityLoading label="جارٍ فحص العدالة على الدفعة الحالية…" />
      ) : error ? (
        <QualityError message={error} onRetry={() => void load()} />
      ) : groups.length === 0 ? (
        <QualityEmpty
          title="لا توجد نتائج فحص عدالة بعد"
          hint="لم يُرجع الخادم فئات قابلة للفحص. تأكد من تحميل دفعة طلاب (من جدول البيانات أو الإدخال) ثم حدّث الفحص."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {groups.map((group) => {
            const ratio = group.disparity_ratio;
            const flagged = Boolean(group.flag_ar) || (typeof ratio === "number" && ratio >= 1.25);
            return (
              <article
                key={group.attribute}
                className="rounded-2xl bg-[#f5f7fb] p-4 ring-1 ring-[#e5eaf1]"
              >
                <header className="mb-3 flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-extrabold text-navy-900">
                    {group.label_ar || group.attribute}
                  </h4>
                  {typeof ratio === "number" && (
                    <span
                      className={`ms-auto rounded-full px-2.5 py-0.5 text-[13px] font-extrabold ring-1 ${
                        flagged
                          ? "bg-amber-50 text-amber-800 ring-amber-200"
                          : "bg-teal-50 text-teal-700 ring-teal-100"
                      }`}
                      title="نسبة أعلى معدل خطورة عالية إلى أدناه بين فئات هذا المتغير"
                    >
                      نسبة التفاوت: <span className="ltr-num">{ratio.toFixed(2)}×</span>
                    </span>
                  )}
                </header>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[320px] text-sm">
                    <thead>
                      <tr className="text-right text-[13px] font-bold text-[#64748b]">
                        <th className="pb-2 font-bold">الفئة</th>
                        <th className="pb-2 font-bold">العدد</th>
                        <th className="pb-2 font-bold">خطورة عالية</th>
                        <th className="pb-2 font-bold">النسبة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(group.categories ?? []).map((cat, i) => {
                        const pct = toPercent(cat.high_risk_rate) ?? 0;
                        return (
                          <tr key={`${String(cat.value)}-${i}`} className="border-t border-[#e5eaf1]">
                            <td className="py-2 font-semibold text-[#172033]">
                              {cat.label_ar || valueLabelAr(cat.value)}
                            </td>
                            <td className="py-2 ltr-num">{cat.n ?? "—"}</td>
                            <td className="py-2 ltr-num">{cat.high_risk_count ?? "—"}</td>
                            <td className="py-2">
                              <span className="flex items-center gap-2">
                                <span className="h-2 w-20 overflow-hidden rounded-full bg-white ring-1 ring-[#e5eaf1]">
                                  <span
                                    className="risk-bar-fill block h-full rounded-full bg-gradient-to-l from-navy-800 to-teal-600"
                                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                                  />
                                </span>
                                <span className="ltr-num font-bold text-navy-900">
                                  {formatPercent(cat.high_risk_rate)}
                                </span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {group.flag_ar && (
                  <p className="mt-3 flex items-start gap-1.5 rounded-btn bg-amber-50 px-3 py-2 text-xs font-semibold leading-relaxed text-amber-800 ring-1 ring-amber-200">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    {group.flag_ar}
                  </p>
                )}
                {group.small_n && (
                  <p className="mt-2 text-xs font-semibold text-[#64748b]">
                    تنبيه: إحدى الفئات صغيرة العدد، فالنسبة غير مستقرة ولا تُبنى عليها
                    استنتاجات.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Intervention impact: risk movement between two monthly snapshots.   */
/* ------------------------------------------------------------------ */

function deltaPoints(value: number | null | undefined): number | null {
  return toPercent(value);
}

function DeltaPill({ value }: { value: number | null | undefined }) {
  const pts = deltaPoints(value);
  if (pts === null) return <span className="text-[#64748b]">—</span>;
  const good = pts < -0.05;
  const bad = pts > 0.05;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ring-1 ${
        good
          ? "bg-teal-50 text-teal-700 ring-teal-100"
          : bad
            ? "bg-rose-50 text-rose-700 ring-rose-200"
            : "bg-[#f5f7fb] text-[#64748b] ring-[#e5eaf1]"
      }`}
    >
      {good ? (
        <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />
      ) : bad ? (
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <Minus className="h-3.5 w-3.5" aria-hidden />
      )}
      <span className="ltr-num">
        {pts > 0 ? "+" : ""}
        {pts.toFixed(1)}
      </span>
      نقطة
    </span>
  );
}

export function InterventionImpactSection() {
  const [data, setData] = useState<InterventionImpactResponse | null>(null);
  const [monthA, setMonthA] = useState("");
  const [monthB, setMonthB] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (a?: string, b?: string) => {
    setLoading(true);
    setError(null);
    try {
      let res = await apiClient.interventionImpact(a, b);
      const months = [...(res.available_months ?? [])].sort();
      // First load (no months chosen): default to the last two snapshots.
      if (!a && !b && months.length >= 2 && !(res.summary && (res.summary.total ?? 0) > 0)) {
        const [lastA, lastB] = [months[months.length - 2], months[months.length - 1]];
        setMonthA(lastA);
        setMonthB(lastB);
        res = await apiClient.interventionImpact(lastA, lastB);
      } else if (months.length >= 2) {
        setMonthA((prev) => prev || months[months.length - 2]);
        setMonthB((prev) => prev || months[months.length - 1]);
      } else if (months.length === 1) {
        setMonthA((prev) => prev || months[0]);
      }
      setData(res);
    } catch (err) {
      setError(errorTextAr(err, "تعذر قياس أثر التدخلات من الخادم."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const months = [...(data?.available_months ?? [])].sort();
  const summary = data?.summary ?? null;
  const hasSummary = Boolean(summary && (summary.total ?? 0) > 0);
  const tiles = [
    { label: "تحسّنت خطورتهم", value: summary?.improved, tone: "bg-teal-50 text-teal-700 ring-teal-100" },
    { label: "مستقرون", value: summary?.stable, tone: "bg-[#f5f7fb] text-[#475569] ring-[#e5eaf1]" },
    { label: "ازدادت خطورتهم", value: summary?.worsened, tone: "bg-rose-50 text-rose-700 ring-rose-200" },
    { label: "إجمالي المقارَنين", value: summary?.total, tone: "bg-navy-50 text-navy-800 ring-navy-100" },
  ];

  return (
    <section className="editorial-card p-5" aria-label="أثر التدخلات بين شهرين">
      <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
        <TrendingDown className="h-5 w-5 text-teal-600" aria-hidden /> أثر التدخلات: حركة
        الخطورة بين شهرين
      </h3>
      <p className="mb-4 text-sm leading-relaxed text-[#64748b]">
        مقارنة مؤشر خطورة الطلاب أنفسهم بين لقطتين شهريتين. انخفاض الخطورة بعد خطة
        تحسين مؤشر مشجع، لكنه ارتباط لا إثبات سببية — قد تتداخل عوامل أخرى (امتحانات،
        ظروف أسرية، تغيّر البيانات).
      </p>

      {months.length >= 2 && (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <label className="text-sm font-bold text-[#172033]">
            الشهر الأول
            <select
              value={monthA}
              onChange={(e) => setMonthA(e.target.value)}
              aria-label="شهر المقارنة الأول"
              className="mt-1 block rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm font-bold text-navy-900 outline-none focus:border-teal-600"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabelAr(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-bold text-[#172033]">
            الشهر الثاني
            <select
              value={monthB}
              onChange={(e) => setMonthB(e.target.value)}
              aria-label="شهر المقارنة الثاني"
              className="mt-1 block rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm font-bold text-navy-900 outline-none focus:border-teal-600"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabelAr(m)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={loading || !monthA || !monthB || monthA === monthB}
            onClick={() => void load(monthA, monthB)}
            className="btn-primary px-5 py-2.5 text-sm font-extrabold disabled:opacity-60"
          >
            {loading ? "جارٍ المقارنة…" : "تطبيق المقارنة"}
          </button>
          {monthA === monthB && monthA && (
            <span className="text-xs font-bold text-amber-700">
              اختر شهرين مختلفين للمقارنة.
            </span>
          )}
        </div>
      )}

      {loading ? (
        <QualityLoading label="جارٍ قياس حركة الخطورة بين الشهرين…" />
      ) : error ? (
        <QualityError message={error} onRetry={() => void load(monthA || undefined, monthB || undefined)} />
      ) : !hasSummary ? (
        <QualityEmpty
          title="لا توجد مقارنة متاحة بعد"
          hint={
            data?.note_ar ||
            "قياس أثر التدخلات يحتاج لقطتين شهريتين على الأقل من مؤشرات الخطورة. شغّل الدورة الشهرية لشهرين متتاليين ثم عد إلى هنا."
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {tiles.map((tile) => (
              <div key={tile.label} className={`rounded-2xl p-4 ring-1 ${tile.tone}`}>
                <p className="text-2xl font-extrabold ltr-num">{tile.value ?? "—"}</p>
                <p className="mt-1 text-xs font-bold">{tile.label}</p>
              </div>
            ))}
            <div className="rounded-2xl bg-gold-400/15 p-4 ring-1 ring-gold-400/40">
              <p className="text-sm font-extrabold text-navy-900">متوسط تغيّر الخطورة</p>
              <p className="mt-2">
                <DeltaPill value={summary?.avg_risk_delta} />
              </p>
            </div>
          </div>

          {(data?.by_plan_status ?? []).length > 0 && (
            <div className="overflow-x-auto rounded-2xl bg-[#f5f7fb] p-4 ring-1 ring-[#e5eaf1]">
              <h4 className="mb-2 text-sm font-extrabold text-navy-900">
                الحركة حسب حالة خطة التحسين
              </h4>
              <table className="w-full min-w-[360px] text-sm">
                <thead>
                  <tr className="text-right text-[13px] font-bold text-[#64748b]">
                    <th className="pb-2 font-bold">حالة الخطة</th>
                    <th className="pb-2 font-bold">عدد الطلاب</th>
                    <th className="pb-2 font-bold">متوسط تغيّر الخطورة</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.by_plan_status ?? []).map((row, i) => (
                    <tr key={`${row.status_ar ?? i}`} className="border-t border-[#e5eaf1]">
                      <td className="py-2 font-semibold text-[#172033]">{row.status_ar || "—"}</td>
                      <td className="py-2 ltr-num">{row.count ?? "—"}</td>
                      <td className="py-2">
                        <DeltaPill value={row.avg_risk_delta} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(data?.top_improvers ?? []).length > 0 && (
            <div className="rounded-2xl bg-[#f5f7fb] p-4 ring-1 ring-[#e5eaf1]">
              <h4 className="mb-2 text-sm font-extrabold text-navy-900">
                الأكثر تحسّنًا (انخفاضًا في الخطورة)
              </h4>
              <ul className="divide-y divide-[#e5eaf1]">
                {(data?.top_improvers ?? []).slice(0, 10).map((row) => (
                  <li
                    key={row.student_id}
                    className="flex flex-wrap items-center gap-2 py-2 text-sm"
                  >
                    <span className="ltr-num font-extrabold text-navy-900">{row.student_id}</span>
                    <span className="text-[#64748b]">
                      من <span className="ltr-num font-bold">{formatPercent(row.risk_a)}</span>{" "}
                      إلى <span className="ltr-num font-bold">{formatPercent(row.risk_b)}</span>
                    </span>
                    <span className="ms-auto">
                      <DeltaPill value={row.delta} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data?.note_ar && (
            <p className="flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-[#64748b]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {data.note_ar}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
