import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Users,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { ClassComparison } from "../components/ClassComparison";
import {
  KpiCard,
  StudentSuccessCenter,
  StudentTable,
} from "../components/widgets";
import type {
  CohortStudentItem,
  HorizonType,
  MetricsSummaryResponse,
  SampleStudentsResponse,
} from "../types/api";
import { isRiskLevel, modelLabelAr } from "../lib/arabic";

interface DashboardPageProps {
  activeHorizon: HorizonType;
  cohortStudents: CohortStudentItem[];
  onInspectStudent: (student: CohortStudentItem) => void;
  onOpenProfile: (student: CohortStudentItem) => void;
  onNavigateTab: (
    tab: "entry" | "plan" | "reports" | "sheets" | "students"
  ) => void;
  /** Counselor is read-only: hide write entry points. */
  canWrite?: boolean;
}

export function DashboardPage({
  activeHorizon,
  cohortStudents,
  onInspectStudent,
  onOpenProfile,
  onNavigateTab,
  canWrite = true,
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
  const cohortHigh = customCohort.filter((s) => isRiskLevel(s.risk_level, "High")).length;
  const cohortMedium = customCohort.filter((s) => isRiskLevel(s.risk_level, "Medium")).length;
  const cohortLow = customCohort.filter((s) => isRiskLevel(s.risk_level, "Low")).length;
  const pct = (n: number) =>
    customCohortCount > 0 ? Math.round((n / customCohortCount) * 100) : 0;
  const plansDonePct = pct(cohortLow);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-card bg-gradient-to-l from-navy-900 via-navy-800 to-teal-600 p-6 text-white shadow-lift">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-emerald-100">
              <ShieldCheck className="h-3.5 w-3.5" />
              الوضع النشط:{" "}
              {activeHorizon === "early"
                ? "التنبؤ المبكر (درجة الفترة الأولى فقط)"
                : "التنبؤ المتأخر (درجتا الفترتين الأولى والثانية)"}
            </span>
            <h2 className="mt-2 text-2xl font-extrabold">
              لوحة القيادة التنفيذية للتنبؤ بالتعثر والتدخل المبكر
            </h2>
            <p className="mt-1 text-sm text-slate-200">
              مؤشرات مرجعية موثقة من ملف نتائج النماذج، وخطط تدخل مؤصلة في الخدمة
              الاجتماعية وعلم النفس السلوكي.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canWrite && (
              <button
                type="button"
                onClick={() => onNavigateTab("entry")}
                className="btn-primary px-4 py-2.5 text-sm font-bold"
              >
                إدخال / رفع بيانات طالب
              </button>
            )}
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
          {/* KPI Cards — literal ChatGPT widget, real cohort data */}
          <div data-tour="kpis" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="إجمالي الطلاب"
              value={String(customCohortCount > 0 ? customCohortCount : kpis?.total_students ?? 1044)}
              badge={customCohortCount > 0 ? "من جداول بيانات جوجل" : "عينة مرجعية"}
              badgeTone="mint"
              icon={<Users className="h-5 w-5" />}
              progressPct={100}
              barClass="bg-teal-600"
              hint={`سجلات العينة المرجعية لإثبات المفهوم: ${kpis?.total_students ?? metrics?.data_summary.total_rows ?? 1044}`}
            />
            <KpiCard
              label="طلاب بخطورة عالية — يحتاجون متابعة"
              value={String(customCohortCount > 0 ? cohortHigh : kpis?.high_risk_count ?? "—")}
              badge="يحتاج متابعة"
              badgeTone="amber"
              icon={<AlertTriangle className="h-5 w-5" />}
              progressPct={customCohortCount > 0 ? pct(cohortHigh) : kpis?.high_risk_pct ?? 0}
              barClass="bg-amber-500"
              hint="تدخل عاجل خلال 48 ساعة"
            />
            <KpiCard
              label="خطط تحسين مكتملة / متابعة دورية"
              value={`${plansDonePct}%`}
              badge="جيد"
              badgeTone="mint"
              icon={<ClipboardCheck className="h-5 w-5" />}
              progressPct={plansDonePct}
              barClass="bg-emerald-500"
              hint={`${cohortLow} طالبًا بخطورة منخفضة من ${customCohortCount}`}
            />
            <KpiCard
              label={`دقة النموذج الفائز (${modelLabelAr(bestModelName)})`}
              value={bestMetrics ? `${(bestMetrics.test_roc_auc * 100).toFixed(1)}%` : "—"}
              badge="المساحة تحت المنحنى في الاختبار"
              badgeTone="lavender"
              icon={<CheckCircle2 className="h-5 w-5" />}
              progressPct={bestMetrics ? bestMetrics.test_roc_auc * 100 : 0}
              barClass="bg-ai-500"
              hint={
                bestMetrics
                  ? `الاستدعاء ${(bestMetrics.test_recall * 100).toFixed(1)}% · مقياس F1 ${(bestMetrics.test_f1 * 100).toFixed(1)}%`
                  : undefined
              }
            />
          </div>

          <StudentSuccessCenter
            data={{
              newAlerts: cohortHigh,
              followupsToday: cohortHigh + cohortMedium,
              plansInProgress: cohortHigh + cohortMedium,
              reportsReady: customCohortCount,
              total: customCohortCount,
            }}
            onNavigate={(tab) => onNavigateTab(tab)}
          />

          <ClassComparison cohortStudents={cohortStudents} />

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
                      <span className="text-rose-700">عالية (0.65 فأكثر)</span>
                      <span className="ltr-num">
                        {kpis.high_risk_count} ({kpis.high_risk_pct}%)
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="risk-bar-fill h-full rounded-full bg-rose-500"
                        style={{ width: `${kpis.high_risk_pct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span className="text-amber-700">متوسطة (من 0.35 إلى أقل من 0.65)</span>
                      <span className="ltr-num">
                        {kpis.medium_risk_count} ({kpis.medium_risk_pct}%)
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="risk-bar-fill h-full rounded-full bg-amber-500"
                        style={{ width: `${kpis.medium_risk_pct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span className="text-emerald-700">منخفضة (أقل من 0.35)</span>
                      <span className="ltr-num">
                        {kpis.low_risk_count} ({kpis.low_risk_pct}%)
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="risk-bar-fill h-full rounded-full bg-emerald-500"
                        style={{ width: `${kpis.low_risk_pct}%` }}
                      />
                    </div>
                  </div>

                  <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    <strong>منطق العتبات غير المتماثل:</strong> إغفال طالب معرّض
                    للتعثر أشد ضررًا تربويًا من إطلاق متابعة داعمة إضافية، لذا تبدأ
                    المتابعة من عتبة منخفضة نسبيًا، بينما تُبقي عتبة الخطورة العالية
                    أعداد الحالات العاجلة لدى المرشد في حدود قابلة للتنفيذ.
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-zinc-800" />
                <h3 className="text-base font-bold text-zinc-900">
                  مقارنة خوارزميات التعلم الآلي (مجموعة الاختبار المحجوزة: 209 طلاب)
                </h3>
              </div>

              {activeScenario && (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                        <th className="px-3 py-2 font-bold">النموذج</th>
                        <th className="px-3 py-2 font-bold">الاستدعاء في التحقق المتقاطع</th>
                        <th className="px-3 py-2 font-bold">الاستدعاء في الاختبار</th>
                        <th className="px-3 py-2 font-bold">مقياس F1 في الاختبار</th>
                        <th className="px-3 py-2 font-bold">المساحة تحت المنحنى في الاختبار</th>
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
                              {modelLabelAr(name)} {isWinner ? "★" : ""}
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
                  <strong>فحص استقرار تداخل الطلبة (تحقق متقاطع خماسي بالمجموعات عبر 662 مجموعة):</strong>{" "}
                  المساحة تحت المنحنى للمبكر ={" "}
                  <span className="font-bold ltr-num">
                    {metrics.student_overlap_sensitivity.early_prediction.group_kfold_5.roc_auc_mean.toFixed(4)}
                  </span>{" "}
                  | المساحة تحت المنحنى للمتأخر ={" "}
                  <span className="font-bold ltr-num">
                    {metrics.student_overlap_sensitivity.late_prediction.group_kfold_5.roc_auc_mean.toFixed(4)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Student table per proposal */}
          <div>
            <div className="mb-4">
              <h3 className="text-base font-extrabold text-navy-900">
                {customCohortCount > 0
                  ? `طلاب جداول بيانات جوجل بعد المعالجة (${customCohortCount}) — مرتبين بالأعلى خطورة`
                  : "أعلى الحالات أولوية للتدخل من العينة المرجعية"}
              </h3>
              <p className="text-xs text-[#64748b]">
                اضغط على الطالب لفتح ملفه الكامل، أو «الخطة» لخطة تحسين الـ3 أسابيع.
              </p>
            </div>
            <StudentTable
              students={tableStudents.map((st) => ({
                ...(st as CohortStudentItem),
                source_origin:
                  customCohortCount > 0
                    ? (st as CohortStudentItem).source_origin
                    : ("sample" as const),
              }))}
              onOpenProfile={onOpenProfile}
              onOpenPlan={onInspectStudent}
            />
          </div>
        </>
      )}
    </div>
  );
}
