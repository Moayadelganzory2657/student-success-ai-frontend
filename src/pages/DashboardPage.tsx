import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ArrowLeft,
  FileText,
  ShieldCheck,
  Sparkles,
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
import { isRiskLevel } from "../lib/arabic";


/** Plain-language cleanup for backend driver/step strings shown to staff. */
function plainText(raw: string): string {
  return raw
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/=[^|،.]+/g, "")
    .replace(/\s*\|\s*/g, "، ")
    .replace(/\s+/g, " ")
    .trim();
}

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
  const spotlight = [...tableStudents].sort(
    (a, b) => b.risk_probability - a.risk_probability
  )[0] as CohortStudentItem | undefined;
  const spotlightName =
    (spotlight?.raw_payload?.["الاسم"] as string | undefined) || spotlight?.student_id;
  const spotlightClass =
    (spotlight?.raw_payload?.["الفصل"] as string | undefined) || "";
  const totalShown = customCohortCount > 0 ? customCohortCount : kpis?.total_students ?? 0;
  const highShown = customCohortCount > 0 ? cohortHigh : kpis?.high_risk_count ?? 0;
  const medShown = customCohortCount > 0 ? cohortMedium : kpis?.medium_risk_count ?? 0;
  const lowShown = customCohortCount > 0 ? cohortLow : kpis?.low_risk_count ?? 0;

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-l from-navy-950 via-navy-900 to-teal-700 p-6 text-white shadow-lift sm:p-7">
        <div aria-hidden className="anim-aurora pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-teal-500/25 blur-[80px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-gold-400/15 blur-[80px]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-teal-200/30 bg-white/12 px-4 py-1.5 text-sm font-bold text-teal-100">
              <ShieldCheck className="h-5 w-5" />
              {activeHorizon === "early"
                ? "تنبيه مبكر — بناءً على درجات الفترة الأولى"
                : "تنبيه محدّث — بناءً على درجات الفترتين"}
            </span>
            <h2 className="mt-3.5 max-w-3xl font-display text-2xl font-extrabold leading-[1.35] sm:text-3xl">
              من يحتاج الدعم الآن؟
            </h2>
            <p className="mt-3 max-w-2xl text-lg leading-[1.8] text-white/85">
              طلاب قد يتعثرون، مرتبون بالأولوية، مع سبب التنبيه وخطوة تالية واضحة.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canWrite && (
              <button
                type="button"
                onClick={() => onNavigateTab("entry")}
                className="btn-primary px-6"
              >
                إدخال / رفع بيانات طالب
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab("reports")}
              className="inline-flex min-h-[52px] items-center rounded-btn border border-white/30 bg-white/10 px-6 text-base font-extrabold text-white transition hover:bg-white/20"
            >
              التقارير
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-card border border-rose-200 bg-rose-50 p-5 text-base font-bold leading-relaxed text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
          {error}
        </div>
      )}

      {loading && !metrics ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton h-44" />
          ))}
        </div>
      ) : (
        <>

          {/* Spotlight + Worktop (Stitch/Taste blend, real cohort data) */}
          {spotlight && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[8fr_4fr]">
              <section aria-label="يحتاج انتباهك الآن" className="editorial-card p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full bg-[var(--tint-red-bg)] px-4 py-1.5 text-sm font-extrabold text-[var(--tint-red-text)]">
                    <AlertTriangle className="h-4 w-4" aria-hidden />
                    يحتاج انتباهك الآن — أولوية قصوى
                  </span>
                  <span className="text-sm font-bold text-[var(--text-secondary)]">
                    {customCohortCount > 0 ? "من بيانات جداول بيانات جوجل" : "من العينة المرجعية"}
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-5">
                  <div className="min-w-0">
                    <h3 className="font-display text-2xl font-extrabold leading-[1.35]">
                      {spotlightName}
                      {spotlightClass ? ` — ${spotlightClass}` : ""}
                    </h3>
                    <p className="mt-2 max-w-xl text-base leading-[1.85] text-[var(--text-secondary)]">
                      مؤشر خطورة{" "}
                      <strong className="text-[var(--tint-red-text)]">
                        {Math.round(spotlight.risk_probability * 100)}%
                      </strong>
                      {spotlight.top_risk_drivers
                        ? ` — أبرز العوامل: ${plainText(spotlight.top_risk_drivers)}`
                        : ""}
                      {spotlight.suggested_next_step
                        ? `. الخطوة المقترحة: ${plainText(spotlight.suggested_next_step).split('—')[0].trim()}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(spotlight)}
                    className="btn-primary shrink-0 px-6"
                  >
                    فتح ملف الطالب
                    <ArrowLeft className="h-5 w-5" aria-hidden />
                  </button>
                </div>
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--border-hairline)] pt-5 text-center sm:grid-cols-4">
                  {[
                    ["إجمالي الطلاب", totalShown, ""],
                    ["خطر مرتفع", highShown, "text-[var(--tint-red-text)]"],
                    ["خطر متوسط", medShown, "text-[var(--tint-gold-text)]"],
                    ["مسار مستقر", lowShown, "text-[var(--tint-teal-text)]"],
                  ].map(([label, value, cls]) => (
                    <div key={label as string}>
                      <dd className={`font-display text-3xl font-extrabold tabular-nums ${cls}`}>{value}</dd>
                      <dt className="mt-1 text-sm font-bold text-[var(--text-secondary)]">{label}</dt>
                    </div>
                  ))}
                </dl>
              </section>

              <section aria-label="أدوات العمل السريع" className="rounded-card bg-gradient-to-b from-navy-900 to-navy-950 p-6 text-white shadow-lift sm:p-7">
                <h3 className="font-display text-xl font-extrabold">أدوات العمل السريع</h3>
                <p className="mt-1 text-sm font-bold text-white/75">إجراءات مباشرة وتوصيات مساعدة</p>
                <div className="mt-5 space-y-3">
                  {[
                    { tab: "plan" as const, icon: Sparkles, title: "خطط التحسين", note: "تدخل موجّه على مدى 3 أسابيع", tint: "bg-ai-500/30 text-ai-200" },
                    { tab: "students" as const, icon: Users, title: "حالات الخطر المرتفع", note: `${highShown} طالبًا بانتظار المتابعة`, tint: "bg-rose-500/25 text-rose-200" },
                    { tab: "reports" as const, icon: FileText, title: "التقارير", note: "تقارير جاهزة لكل دور", tint: "bg-teal-500/25 text-teal-200" },
                  ].map((a) => (
                    <button
                      key={a.tab}
                      type="button"
                      onClick={() => onNavigateTab(a.tab)}
                      className="flex min-h-[64px] w-full items-center gap-3 rounded-[16px] border border-white/15 bg-white/5 px-4 py-3 text-start transition hover:bg-white/10"
                    >
                      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${a.tint}`}>
                        <a.icon className="h-6 w-6" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-extrabold">{a.title}</span>
                        <span className="block text-[13px] font-bold text-white/70">{a.note}</span>
                      </span>
                      <ArrowLeft className="h-5 w-5 shrink-0 text-white/70" aria-hidden />
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* KPI Cards — literal ChatGPT widget, real cohort data */}
          <div data-tour="kpis" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="إجمالي الطلاب"
              value={String(customCohortCount > 0 ? customCohortCount : kpis?.total_students ?? 1044)}
              badge={customCohortCount > 0 ? "من جداول بيانات جوجل" : "عينة مرجعية"}
              badgeTone="mint"
              icon={<Users className="h-5 w-5" />}
              progressPct={100}
              barClass="bg-teal-600"
              hint="عدد الطلاب المتابَعين في النظام"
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
              barClass="bg-teal-600"
              hint={`${cohortLow} طالبًا بخطورة منخفضة من ${customCohortCount}`}
            />
            <KpiCard
              label="قدرة النظام على التمييز"
              value={bestMetrics ? `${(bestMetrics.test_roc_auc * 100).toFixed(1)}%` : "—"}
              badge="قِيست على بيانات سابقة"
              badgeTone="lavender"
              icon={<CheckCircle2 className="h-5 w-5" />}
              progressPct={bestMetrics ? bestMetrics.test_roc_auc * 100 : 0}
              barClass="bg-ai-500"
              hint="كلما اقتربت من 100% كان التمييز بين المحتاج للدعم وغيره أفضل"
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
            <div className="editorial-card p-6 sm:p-7">
              <div className="mb-5 flex items-center gap-3">
                <BarChart3 className="h-7 w-7 text-teal-700 dark:text-teal-200" />
                <h3 className="font-display text-xl font-extrabold">
                  توزيع مستويات الخطورة ({activeHorizon === "early" ? "المبكر" : "المتأخر"})
                </h3>
              </div>

              {kpis && (
                <div className="space-y-4">
                <div className="mb-6 flex flex-wrap items-center gap-6">
                  <svg viewBox="0 0 160 160" className="h-40 w-40 shrink-0" role="img" aria-label={`توزيع الخطورة: مرتفعة ${kpis.high_risk_pct} بالمئة، متوسطة ${kpis.medium_risk_pct} بالمئة، منخفضة ${kpis.low_risk_pct} بالمئة`}>
                    {(() => {
                      const C = 2 * Math.PI * 62;
                      const segs = [
                        [kpis.low_risk_pct, "#18a6a0"],
                        [kpis.medium_risk_pct, "#f3b544"],
                        [kpis.high_risk_pct, "#e11d48"],
                      ] as const;
                      let acc = 0;
                      return segs.map(([pctVal, color]) => {
                        const len = (pctVal / 100) * C;
                        const el = (
                          <circle key={color} cx="80" cy="80" r="62" fill="none" stroke={color} strokeWidth="22"
                            strokeDasharray={`${Math.max(len - 3, 0)} ${C - len + 3}`}
                            strokeDashoffset={-acc} transform="rotate(-90 80 80)" />
                        );
                        acc += len;
                        return el;
                      });
                    })()}
                    <text x="80" y="76" textAnchor="middle" className="fill-current font-display text-[26px] font-extrabold">{kpis.total_students}</text>
                    <text x="80" y="98" textAnchor="middle" className="fill-current text-[13px] font-bold opacity-70">إجمالي الطلاب</text>
                  </svg>
                  <ul className="min-w-[180px] flex-1 space-y-2.5 text-base font-extrabold">
                    <li className="flex items-center justify-between gap-3"><span className="text-[var(--tint-teal-text)]">خطر منخفض</span><span className="tabular-nums" dir="ltr">{kpis.low_risk_count} ({kpis.low_risk_pct}%)</span></li>
                    <li className="flex items-center justify-between gap-3"><span className="text-[var(--tint-gold-text)]">خطر متوسط</span><span className="tabular-nums" dir="ltr">{kpis.medium_risk_count} ({kpis.medium_risk_pct}%)</span></li>
                    <li className="flex items-center justify-between gap-3"><span className="text-[var(--tint-red-text)]">خطر مرتفع</span><span className="tabular-nums" dir="ltr">{kpis.high_risk_count} ({kpis.high_risk_pct}%)</span></li>
                  </ul>
                </div>

                  <div>
                    <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm font-extrabold">
                      <span className="text-rose-700">خطر مرتفع — تدخل عاجل</span>
                      <span className="ltr-num">
                        {kpis.high_risk_count} ({kpis.high_risk_pct}%)
                      </span>
                    </div>
                    <div className="h-3.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                      <div
                        className="risk-bar-fill h-full rounded-full bg-rose-500"
                        style={{ width: `${kpis.high_risk_pct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm font-extrabold">
                      <span className="text-amber-700">خطر متوسط — متابعة أسبوعية</span>
                      <span className="ltr-num">
                        {kpis.medium_risk_count} ({kpis.medium_risk_pct}%)
                      </span>
                    </div>
                    <div className="h-3.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                      <div
                        className="risk-bar-fill h-full rounded-full bg-amber-500"
                        style={{ width: `${kpis.medium_risk_pct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm font-extrabold">
                      <span className="text-teal-700 dark:text-teal-200">خطر منخفض — مسار مستقر</span>
                      <span className="ltr-num">
                        {kpis.low_risk_count} ({kpis.low_risk_pct}%)
                      </span>
                    </div>
                    <div className="h-3.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                      <div
                        className="risk-bar-fill h-full rounded-full bg-teal-600"
                        style={{ width: `${kpis.low_risk_pct}%` }}
                      />
                    </div>
                  </div>

                  <p className="rounded-[18px] bg-[var(--surface-elevated)] p-4 text-sm font-semibold leading-[1.85] text-[var(--text-secondary)]">
                    نفضّل تنبيهًا زائدًا على إغفال طالب محتاج؛ لذلك تبدأ
                    المتابعة مبكرًا، ويبقى القرار النهائي للمرشد.
                  </p>
                </div>
              )}
            </div>

            <div className="editorial-card p-6 sm:p-7">
              <div className="mb-5 flex items-center gap-3">
                <ClipboardCheck className="h-7 w-7 text-teal-700 dark:text-teal-200" />
                <h3 className="font-display text-xl font-extrabold">كيف يقرر سند؟</h3>
              </div>
              <ol className="space-y-4 text-base leading-[1.85] text-[var(--text-secondary)]">
                <li><strong className="text-[var(--text-primary)]">1. يقرأ البيانات:</strong> درجات الطالب وحضوره وغيابه.</li>
                <li><strong className="text-[var(--text-primary)]">2. يحسب مؤشر الخطورة:</strong> ويوضح أهم أسبابه بالعربية.</li>
                <li><strong className="text-[var(--text-primary)]">3. يقترح الخطوة التالية:</strong> خطة تحسين ومتابعة أسبوعية، والقرار النهائي للمرشد.</li>
              </ol>
              {bestMetrics && (
                <p className="mt-5 rounded-[18px] bg-[var(--surface-elevated)] p-4 text-sm font-semibold leading-[1.85] text-[var(--text-secondary)]">
                  عند اختبار النظام على بيانات سابقة لم يرها من قبل، بلغت قدرته
                  على التمييز بين المحتاج للدعم وغيره{" "}
                  <strong className="ltr-num">{(bestMetrics.test_roc_auc * 100).toFixed(1)}%</strong>.
                  المؤشر مساعد للقرار، وليس حكمًا نهائيًا على الطالب.
                </p>
              )}
            </div>
          </div>

          {/* Student table per proposal */}
          <div>
            <div className="mb-4">
              <h3 className="font-display text-2xl font-extrabold">
                {customCohortCount > 0
                  ? `طلاب جداول بيانات جوجل بعد المعالجة (${customCohortCount}) — مرتبين بالأعلى خطورة`
                  : "أعلى الحالات أولوية للتدخل من العينة المرجعية"}
              </h3>
              <p className="mt-1.5 text-base font-semibold text-[var(--text-secondary)]">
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
