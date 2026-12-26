import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Users,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { RiskBadge } from "../components/RiskBadge";
import type {
  CohortStudentItem,
  HorizonType,
  MetricsSummaryResponse,
  SampleStudentsResponse,
} from "../types/api";

interface DashboardPageProps {
  activeHorizon: HorizonType;
  cohortStudents: CohortStudentItem[];
  onInspectStudent: (student: CohortStudentItem) => void;
  onNavigateTab: (tab: "entry" | "plan" | "reports" | "sheets" | "alignment") => void;
}

export function DashboardPage({
  activeHorizon,
  cohortStudents,
  onInspectStudent,
  onNavigateTab,
}: DashboardPageProps) {
  const [metrics, setMetrics] = useState<MetricsSummaryResponse | null>(null);
  const [sample, setSample] = useState<SampleStudentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      apiClient.getMetrics(),
      apiClient.getSampleStudents({ horizon: activeHorizon, limit: 8, offset: 0 }),
    ])
      .then(([m, s]) => {
        if (!cancelled) {
          setMetrics(m);
          setSample(s);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof APIClientError
              ? err.messageAr
              : "تعذر تحميل بيانات لوحة المعلومات من الخادم."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeHorizon]);

  const activeScenario =
    activeHorizon === "early" ? metrics?.early_prediction : metrics?.late_prediction;
  const bestModelName = activeScenario?.best_model ?? (activeHorizon === "early" ? "Logistic Regression" : "Random Forest");
  const bestMetrics = activeScenario?.metrics?.[bestModelName];
  const kpis = sample?.summary_kpis;

  const customCohort = cohortStudents
    .filter((s) => s.source_origin !== "sample")
    .slice()
    .sort((a, b) => b.risk_probability - a.risk_probability);
  const customCohortCount = customCohort.length;
  const tableStudents = customCohortCount > 0 ? customCohort : sample?.students ?? [];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-l from-navy-800 via-navy-700 to-teal-700 p-6 text-white shadow-md">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-emerald-100">
              <ShieldCheck className="h-3.5 w-3.5" />
              الوضع النشط:{" "}
              {activeHorizon === "early"
                ? "التنبؤ المبكر (G1 فقط — بدون G2/G3)"
                : "التنبؤ المتأخر (G1 + G2 — بدون G3)"}
            </span>
            <h2 className="mt-2 text-2xl font-extrabold">
              لوحة القيادة التنفيذية للتنبؤ بالتعثر والتدخل المبكر
            </h2>
            <p className="mt-1 text-sm text-slate-200">
              مؤشرات مرجعية متطابقة 100% مع{" "}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs ltr-num">
                metrics_summary.json
              </code>{" "}
              وخطط تدخل مؤصلة في الخدمة الاجتماعية وعلم النفس السلوكي.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab("entry")}
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow hover:bg-emerald-800 transition"
            >
              إدخال / رفع بيانات طالب
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("reports")}
              className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20 transition"
            >
              استوديو التقارير الذكية
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading && !metrics ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200" />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold">إجمالي سجلات المرجع (PoC)</span>
                <Users className="h-5 w-5 text-zinc-800" />
              </div>
              <div className="mt-2 text-3xl font-extrabold text-zinc-900 ltr-num">
                {kpis?.total_students ?? metrics?.data_summary.total_rows ?? 1044}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                دفعة الجلسة المضافة:{" "}
                <span className="font-bold text-emerald-800 ltr-num">{customCohortCount}</span> طالب
              </div>
            </div>

            <div className="rounded-xl border border-rose-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-rose-700">
                <span className="text-xs font-semibold">خطورة مرتفعة (≥ 65%)</span>
                <AlertTriangle className="h-5 w-5 text-rose-600" />
              </div>
              <div className="mt-2 text-3xl font-extrabold text-rose-700 ltr-num">
                {kpis?.high_risk_count ?? "—"}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                النسبة:{" "}
                <span className="font-bold ltr-num">{kpis?.high_risk_pct ?? 0}%</span> — تدخل عاجل 48 ساعة
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-amber-700">
                <span className="text-xs font-semibold">خطورة متوسطة (35%–64.9%)</span>
                <Activity className="h-5 w-5 text-amber-600" />
              </div>
              <div className="mt-2 text-3xl font-extrabold text-amber-700 ltr-num">
                {kpis?.medium_risk_count ?? "—"}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                النسبة:{" "}
                <span className="font-bold ltr-num">{kpis?.medium_risk_pct ?? 0}%</span> — متابعة موجهة Tier 2
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-emerald-700">
                <span className="text-xs font-semibold">نموذج التحقق الفائز ({bestModelName})</span>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <div className="mt-2 text-3xl font-extrabold text-emerald-700 ltr-num">
                {bestMetrics ? `${(bestMetrics.test_roc_auc * 100).toFixed(2)}%` : "—"}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Recall اختبار:{" "}
                <span className="font-bold ltr-num">
                  {bestMetrics ? `${(bestMetrics.test_recall * 100).toFixed(2)}%` : "—"}
                </span>{" "}
                | F1:{" "}
                <span className="font-bold ltr-num">
                  {bestMetrics ? `${(bestMetrics.test_f1 * 100).toFixed(2)}%` : "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Risk Breakdown + Model Comparison */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-emerald-800" />
                <h3 className="text-base font-bold text-zinc-900">
                  توزيع مستويات الخطورة ({activeHorizon === "early" ? "المبكر" : "المتأخر"})
                </h3>
              </div>

              {kpis && (
                <div className="space-y-4">
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span className="text-rose-700">مرتفع (High ≥ 0.65)</span>
                      <span className="ltr-num">
                        {kpis.high_risk_count} ({kpis.high_risk_pct}%)
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-rose-500"
                        style={{ width: `${kpis.high_risk_pct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span className="text-amber-700">متوسط (Medium 0.35–0.65)</span>
                      <span className="ltr-num">
                        {kpis.medium_risk_count} ({kpis.medium_risk_pct}%)
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-amber-500"
                        style={{ width: `${kpis.medium_risk_pct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span className="text-emerald-700">منخفض (Low &lt; 0.35)</span>
                      <span className="ltr-num">
                        {kpis.low_risk_count} ({kpis.low_risk_pct}%)
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${kpis.low_risk_pct}%` }}
                      />
                    </div>
                  </div>

                  <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    <strong>منطق العتبات غير المتماثل:</strong>{" "}
                    {metrics?.risk_thresholds.rationale}
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-zinc-800" />
                <h3 className="text-base font-bold text-zinc-900">
                  مقارنة خوارزميات التعلم الآلي (مجموعة الاختبار المحجوزة n=209)
                </h3>
              </div>

              {activeScenario && (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                        <th className="px-3 py-2 font-bold">النموذج</th>
                        <th className="px-3 py-2 font-bold">CV Recall</th>
                        <th className="px-3 py-2 font-bold">Test Recall</th>
                        <th className="px-3 py-2 font-bold">Test F1</th>
                        <th className="px-3 py-2 font-bold">Test AUC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(activeScenario.metrics).map(([name, m]) => {
                        const isWinner = name === activeScenario.best_model;
                        return (
                          <tr
                            key={name}
                            className={`border-b border-slate-100 ${
                              isWinner ? "bg-emerald-50/70/70 font-bold text-zinc-950" : "text-slate-700"
                            }`}
                          >
                            <td className="px-3 py-2">
                              {name} {isWinner ? "★" : ""}
                            </td>
                            <td className="px-3 py-2 ltr-num">
                              {(m.cv_recall_mean * 100).toFixed(2)}%
                            </td>
                            <td className="px-3 py-2 ltr-num">
                              {(m.test_recall * 100).toFixed(2)}%
                            </td>
                            <td className="px-3 py-2 ltr-num">
                              {(m.test_f1 * 100).toFixed(2)}%
                            </td>
                            <td className="px-3 py-2 ltr-num">
                              {m.test_roc_auc.toFixed(4)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {metrics?.student_overlap_sensitivity && (
                <div className="mt-4 rounded-lg border border-emerald-200/80 bg-emerald-50/70/60 p-3 text-xs text-teal-900">
                  <strong>فحص استقرار تداخل الطلبة (GroupKFold-5 عبر 662 مجموعة):</strong>{" "}
                  AUC المبكر ={" "}
                  <span className="font-bold ltr-num">
                    {metrics.student_overlap_sensitivity.early_prediction.group_kfold_5.roc_auc_mean.toFixed(4)}
                  </span>{" "}
                  | AUC المتأخر ={" "}
                  <span className="font-bold ltr-num">
                    {metrics.student_overlap_sensitivity.late_prediction.group_kfold_5.roc_auc_mean.toFixed(4)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Top Priority Sample Students */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-zinc-900">
                  {customCohortCount > 0
                    ? `طلاب Google Sheets بعد المعالجة (${customCohortCount}) — مرتبين بالأعلى خطورة`
                    : "أعلى الحالات أولوية للتدخل من العينة المرجعية"}
                </h3>
                <p className="text-xs text-slate-500">
                  اضغط على «فتح خطة التحسين» لاستعراض دورة الذكاء الاصطناعي الوكيلي وخطة الـ 3 أسابيع المؤصلة.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                    <th className="px-3 py-2.5">المعرّف</th>
                    <th className="px-3 py-2.5">المادة</th>
                    <th className="px-3 py-2.5">G1</th>
                    {activeHorizon === "late" && <th className="px-3 py-2.5">G2</th>}
                    <th className="px-3 py-2.5">الغياب</th>
                    <th className="px-3 py-2.5">مستوى الخطورة</th>
                    <th className="px-3 py-2.5">أبرز الدوافع</th>
                    <th className="px-3 py-2.5">الإجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {tableStudents.map((st) => (
                    <tr key={`${st.student_id}-${st.subject}`} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-bold text-zinc-900 ltr-num">{st.student_id}</td>
                      <td className="px-3 py-2.5">{st.subject}</td>
                      <td className="px-3 py-2.5 ltr-num">{st.G1 ?? "—"}</td>
                      {activeHorizon === "late" && (
                        <td className="px-3 py-2.5 ltr-num">{st.G2 ?? "—"}</td>
                      )}
                      <td className="px-3 py-2.5 ltr-num">{st.absences ?? "—"}</td>
                      <td className="px-3 py-2.5">
                        <RiskBadge level={st.risk_level} percent={st.risk_percent} />
                      </td>
                      <td className="px-3 py-2.5 max-w-xs truncate text-slate-600" title={st.top_risk_drivers}>
                        {st.top_risk_drivers}
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            onInspectStudent({
                              ...st,
                              source_origin:
                                customCohortCount > 0 ? (st as CohortStudentItem).source_origin : "sample",
                            })
                          }
                          className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-900 transition"
                        >
                          فتح خطة التحسين
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
