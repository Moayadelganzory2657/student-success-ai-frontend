import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ArrowLeft,
  FileText,
  KanbanSquare,
  Lightbulb,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { Bar3DChart, Donut3D } from "../components/Charts3D";
import { ClassComparison } from "../components/ClassComparison";
import {
  KpiCard,
  StudentSuccessCenter,
  StudentTable,
} from "../components/widgets";
import type {
  CohortStudentItem,
  DashboardSummary,
  HealthResponse,
  HorizonType,
  MetricsSummaryResponse,
  SampleStudentsResponse,
} from "../types/api";

export type DashboardNavTab =
  | "entry" | "plan" | "reports" | "sheets" | "students"
  | "kanban" | "calendar" | "ai" | "myprofile";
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
  onNavigateTab: (tab: DashboardNavTab) => void;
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
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const liveBusy = useRef(false);

  /** Live layer: dashboard summary + health, polled every 30s. A failed
   *  poll keeps the last good numbers and flags the indicator offline. */
  const refreshLive = useCallback(async () => {
    if (liveBusy.current) return;
    liveBusy.current = true;
    setRefreshing(true);
    const [sumRes, healthRes] = await Promise.allSettled([
      apiClient.getDashboardSummary(),
      apiClient.getHealth(),
    ]);
    if (sumRes.status === "fulfilled") setSummary(sumRes.value);
    if (healthRes.status === "fulfilled") setHealth(healthRes.value);
    else setHealth(null);
    if (sumRes.status === "fulfilled" || healthRes.status === "fulfilled") {
      setLastUpdated(new Date());
      setLiveError(
        sumRes.status === "rejected"
          ? "ملخص اللوحة غير متاح بعد من الخادم — تُعرض أحدث بيانات متاحة."
          : null
      );
    } else {
      setLiveError("تعذر الاتصال بالخادم — تُعرض آخر بيانات محملة.");
    }
    setRefreshing(false);
    liveBusy.current = false;
  }, []);

  useEffect(() => {
    void refreshLive();
    const id = window.setInterval(() => {
      if (!document.hidden) void refreshLive();
    }, 30_000);
    return () => window.clearInterval(id);
  }, [refreshLive]);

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
  const totalShown = summary?.total_students ?? (customCohortCount > 0 ? customCohortCount : kpis?.total_students ?? 0);
  const highShown = summary?.high_risk_count ?? (customCohortCount > 0 ? cohortHigh : kpis?.high_risk_count ?? 0);
  const medShown = summary?.medium_risk_count ?? (customCohortCount > 0 ? cohortMedium : kpis?.medium_risk_count ?? 0);
  const lowShown = summary?.low_risk_count ?? (customCohortCount > 0 ? cohortLow : kpis?.low_risk_count ?? 0);
  const riskPct = (count: number, serverPct: number | null | undefined) =>
    serverPct ?? (totalShown > 0 ? Math.round((count / totalShown) * 1000) / 10 : 0);
  const highPct = riskPct(highShown, summary?.high_risk_pct ?? kpis?.high_risk_pct);
  const medPct = riskPct(medShown, summary?.medium_risk_pct ?? kpis?.medium_risk_pct);
  const lowPct = riskPct(lowShown, summary?.low_risk_pct ?? kpis?.low_risk_pct);
  const liveOnline = health !== null;
  const lastUpdatedLabel = lastUpdated
    ? lastUpdated.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : "—";

  const validTabs: DashboardNavTab[] = ["students", "kanban", "calendar", "ai", "reports", "plan", "entry", "sheets", "myprofile"];
  const insightCards: {
    title: string; detail: string; tab: DashboardNavTab;
    icon: typeof Lightbulb; tone: string;
  }[] = [
    ...(summary?.insights ?? []).map((i) => ({
      title: i.title_ar,
      detail: i.detail_ar ?? "من ملخص الخادم المباشر",
      tab: (validTabs.includes(i.tab as DashboardNavTab) ? i.tab : "ai") as DashboardNavTab,
      icon: Lightbulb,
      tone: i.severity === "high" ? "text-[var(--tint-red-text)] bg-[var(--tint-red-bg)]"
        : i.severity === "medium" ? "text-[var(--tint-gold-text)] bg-[var(--tint-gold-bg)]"
        : "text-[var(--tint-teal-text)] bg-[var(--tint-teal-bg)]",
    })),
    {
      title: `${highShown} طالبًا بخطورة مرتفعة`,
      detail: "راجع ملفاتهم وابدأ التدخل خلال 48 ساعة",
      tab: "students" as const, icon: AlertTriangle,
      tone: "text-[var(--tint-red-text)] bg-[var(--tint-red-bg)]",
    },
    {
      title: summary?.tasks_overdue != null
        ? `${summary.tasks_overdue} مهمة متأخرة`
        : "مهام المتابعة والتدخل",
      detail: summary?.tasks_due_today != null
        ? `${summary.tasks_due_today} مهمة تستحق اليوم — حرّكها على لوحة كانبان`
        : "نظّم التدخلات على لوحة كانبان واسحبها بين المراحل",
      tab: "kanban" as const, icon: KanbanSquare,
      tone: "text-[var(--tint-gold-text)] bg-[var(--tint-gold-bg)]",
    },
    {
      title: summary?.alerts_unread != null
        ? `${summary.alerts_unread} تنبيهًا جديدًا`
        : "التنبيهات المبكرة",
      detail: "من تراجع ولماذا — ثم حوّل التنبيه إلى مهمة متابعة",
      tab: "ai" as const, icon: BellRing,
      tone: "text-ai-600 bg-ai-500/10",
    },
    {
      title: summary?.reports_total != null
        ? `${summary.reports_total} تقريرًا جاهزًا`
        : "تقارير الشهر",
      detail: summary?.reports_latest_month
        ? `أحدث شهر: ${summary.reports_latest_month} — ولّد وشارك من صفحة التقارير`
        : "ولّد تقارير لكل دور وشاركها بأمان",
      tab: "reports" as const, icon: FileText,
      tone: "text-[var(--tint-teal-text)] bg-[var(--tint-teal-bg)]",
    },
    {
      title: "مواعيد هذا الأسبوع",
      detail: "استحقاقات المهام والمتابعات مرتبة باليوم في التقويم",
      tab: "calendar" as const, icon: CalendarDays,
      tone: "text-[var(--tint-teal-text)] bg-[var(--tint-teal-bg)]",
    },
  ].slice(0, 6);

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
            <div className="mt-4 flex flex-wrap items-center gap-2" role="status" aria-live="polite">
              <span className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 py-1.5 text-sm font-extrabold ${liveOnline ? "bg-teal-400/20 text-teal-100" : "bg-rose-400/20 text-rose-100"}`}>
                <span aria-hidden className={`sanad-live-dot h-2.5 w-2.5 rounded-full ${liveOnline ? "bg-teal-300 text-teal-300" : "bg-rose-300 text-rose-300"}`} />
                {liveOnline ? "مباشر — يتحدث كل 30 ثانية" : "الخادم غير متصل حاليًا"}
              </span>
              <span className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-bold text-white/85">
                <Activity className="h-4 w-4" aria-hidden />
                آخر تحديث: <span className="ltr-num">{lastUpdatedLabel}</span>
                {health ? <>· الإصدار <span dir="ltr" className="ltr-num">v{health.version}</span></> : null}
              </span>
              <button
                type="button"
                onClick={() => void refreshLive()}
                disabled={refreshing}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-1.5 text-sm font-extrabold text-white transition hover:bg-white/20 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
                تحديث الآن
              </button>
            </div>
            {liveError && <p className="mt-2 text-sm font-bold text-gold-100">{liveError}</p>}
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
              <section aria-label="يحتاج انتباهك الآن" className="editorial-card p-5">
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
              value={String(totalShown || "—")}
              badge={summary ? "مباشر من الخادم" : customCohortCount > 0 ? "من جداول بيانات جوجل" : "عينة مرجعية"}
              badgeTone="mint"
              icon={<Users className="h-5 w-5" />}
              progressPct={100}
              barClass="bg-teal-600"
              hint="عدد الطلاب المتابَعين في النظام"
            />
            <KpiCard
              label="طلاب بخطورة عالية — يحتاجون متابعة"
              value={String(highShown)}
              badge="يحتاج متابعة"
              badgeTone="amber"
              icon={<AlertTriangle className="h-5 w-5" />}
              progressPct={highPct}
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

          {/* Smart insights — every card is a doorway to the work */}
          <section aria-label="رؤى ذكية" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-2xl font-extrabold">
                <Lightbulb className="h-7 w-7 text-gold-500" aria-hidden />
                رؤى ذكية — ماذا تفعل الآن؟
              </h3>
              <span className="text-sm font-bold text-[var(--text-secondary)]">
                {summary ? "من ملخص الخادم المباشر وبيانات الدفعة" : "من بيانات الدفعة الحالية"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {insightCards.map((card, i) => (
                <button
                  key={`${card.title}-${i}`}
                  type="button"
                  onClick={() => onNavigateTab(card.tab)}
                  className="editorial-card group flex min-h-[104px] items-start gap-3 p-5 text-start"
                >
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${card.tone}`}>
                    <card.icon className="h-6 w-6" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-extrabold leading-snug">{card.title}</span>
                    <span className="mt-1 block text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">{card.detail}</span>
                  </span>
                  <ArrowLeft className="mt-1 h-5 w-5 shrink-0 text-[var(--text-muted)] transition group-hover:-translate-x-1" aria-hidden />
                </button>
              ))}
            </div>
          </section>

          {/* Full details from the live summary (+ health) */}
          <section aria-label="تفاصيل النظام المباشرة" className="editorial-card p-5">
            <h3 className="flex items-center gap-2 font-display text-xl font-extrabold">
              <Activity className="h-6 w-6 text-teal-700 dark:text-teal-200" aria-hidden />
              كل التفاصيل — ملخص مباشر
            </h3>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-center md:grid-cols-4 xl:grid-cols-6">
              {([
                ["إجمالي الطلاب", totalShown],
                ["متوسط الخطورة", summary?.avg_risk_percent != null ? `${summary.avg_risk_percent}%` : kpis ? `${Math.round(kpis.avg_risk_percent)}%` : "—"],
                ["متوسط الغياب", summary?.avg_absences ?? kpis?.avg_absences ?? "—"],
                ["مهام مفتوحة", summary?.tasks_open ?? "—"],
                ["مهام متأخرة", summary?.tasks_overdue ?? "—"],
                ["تستحق اليوم", summary?.tasks_due_today ?? "—"],
                ["مهام مكتملة", summary?.tasks_done ?? "—"],
                ["إجمالي المهام", summary?.tasks_total ?? "—"],
                ["تقارير جاهزة", summary?.reports_total ?? "—"],
                ["تنبيهات جديدة", summary?.alerts_unread ?? summary?.alerts_total ?? "—"],
                ["مصادر مرجعية", health?.sources_count ?? "—"],
                ["حالة النماذج", health ? (health.models_loaded ? "محمّلة" : "غير محمّلة") : "—"],
              ] as [string, string | number][]).map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-[var(--surface-elevated)] px-2 py-4">
                  <dd className="font-display text-2xl font-extrabold tabular-nums">{value}</dd>
                  <dt className="mt-1 text-[13px] font-bold text-[var(--text-secondary)]">{label}</dt>
                </div>
              ))}
            </dl>
            {summary && Object.keys(summary.extra_counts).length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {Object.entries(summary.extra_counts).slice(0, 12).map(([k, v]) => (
                  <span key={k} className="rounded-full bg-[var(--tint-teal-bg)] px-3 py-1 text-[13px] font-bold text-[var(--tint-teal-text)]">
                    {k}: <span className="ltr-num">{v}</span>
                  </span>
                ))}
              </div>
            )}
            {health && (
              <p className="mt-4 text-sm font-semibold text-[var(--text-secondary)]">
                نموذج التنبيه المبكر: <span dir="ltr" className="ltr-num font-bold">{health.early_model}</span>
                {" · "}نموذج التنبيه المحدّث: <span dir="ltr" className="ltr-num font-bold">{health.late_model}</span>
              </p>
            )}
          </section>

          {summary && summary.classes.length > 0 && (
            <section aria-label="الطلاب حسب الفصل" className="editorial-card p-5">
              <h3 className="font-display text-xl font-extrabold">الطلاب حسب الفصل — رسم ثلاثي الأبعاد</h3>
              <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">مرّر المؤشر فوق الرسم ليميل معك. الارتفاع = إجمالي طلاب الفصل.</p>
              <div className="mt-2">
                <Bar3DChart
                  ariaLabel="إجمالي الطلاب حسب الفصل"
                  items={summary.classes.slice(0, 8).map((c, i) => ({
                    label: c.class_name,
                    value: c.total ?? 0,
                    color: ["#12857f", "#2867c7", "#654cc4", "#e5a52e", "#18a6a0", "#16508f"][i % 6],
                    hint: `${c.class_name}: ${c.total ?? "—"} طالبًا، خطورة مرتفعة ${c.high_risk ?? "—"}، متوسط خطورة ${c.avg_risk_percent ?? "—"}%`,
                  }))}
                />
              </div>
              <ul className="mt-2 flex flex-wrap gap-2 text-[13px] font-bold text-[var(--text-secondary)]">
                {summary.classes.slice(0, 8).map((c) => (
                  <li key={c.class_name} className="rounded-full bg-[var(--surface-elevated)] px-3 py-1">
                    {c.class_name}: خطورة مرتفعة {c.high_risk ?? "—"} · متوسط {c.avg_risk_percent ?? "—"}%
                  </li>
                ))}
              </ul>
            </section>
          )}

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
            <div className="editorial-card p-5">
              <div className="mb-5 flex items-center gap-3">
                <BarChart3 className="h-7 w-7 text-teal-700 dark:text-teal-200" />
                <h3 className="font-display text-xl font-extrabold">
                  توزيع مستويات الخطورة ({activeHorizon === "early" ? "المبكر" : "المتأخر"})
                </h3>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-6">
                  <Donut3D
                    centerValue={String(totalShown)}
                    centerLabel="إجمالي الطلاب"
                    segments={[
                      { label: "خطر منخفض", value: lowShown, color: "#18a6a0" },
                      { label: "خطر متوسط", value: medShown, color: "#f3b544" },
                      { label: "خطر مرتفع", value: highShown, color: "#e11d48" },
                    ]}
                  />
                  <ul className="min-w-[180px] flex-1 space-y-2.5 text-base font-extrabold">
                    <li className="flex items-center justify-between gap-3"><span className="text-[var(--tint-teal-text)]">خطر منخفض — مسار مستقر</span><span className="tabular-nums" dir="ltr">{lowShown} ({lowPct}%)</span></li>
                    <li className="flex items-center justify-between gap-3"><span className="text-[var(--tint-gold-text)]">خطر متوسط — متابعة أسبوعية</span><span className="tabular-nums" dir="ltr">{medShown} ({medPct}%)</span></li>
                    <li className="flex items-center justify-between gap-3"><span className="text-[var(--tint-red-text)]">خطر مرتفع — تدخل عاجل</span><span className="tabular-nums" dir="ltr">{highShown} ({highPct}%)</span></li>
                  </ul>
                </div>
                <Bar3DChart
                  ariaLabel="أعداد الطلاب حسب مستوى الخطورة"
                  height={210}
                  items={[
                    { label: "خطر مرتفع", value: highShown, color: "#e11d48", hint: `${highShown} طالبًا (${highPct}%) — تدخل عاجل` },
                    { label: "خطر متوسط", value: medShown, color: "#f3b544", hint: `${medShown} طالبًا (${medPct}%) — متابعة أسبوعية` },
                    { label: "خطر منخفض", value: lowShown, color: "#18a6a0", hint: `${lowShown} طالبًا (${lowPct}%) — مسار مستقر` },
                  ]}
                />
              </div>
            </div>

            <div className="editorial-card p-5">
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
