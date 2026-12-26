import { Suspense, lazy, useEffect, useState } from "react";
import {
  Bell,
  BookMarked,
  Bot,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sheet,
  Sun,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { API_BASE_URL, apiClient } from "./api/client";
const AlignmentSourcesPage = lazy(() =>
  import("./pages/AlignmentSourcesPage").then((m) => ({ default: m.AlignmentSourcesPage }))
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const GoogleSheetsPage = lazy(() =>
  import("./pages/GoogleSheetsPage").then((m) => ({ default: m.GoogleSheetsPage }))
);
const ImprovementPlanPage = lazy(() =>
  import("./pages/ImprovementPlanPage").then((m) => ({ default: m.ImprovementPlanPage }))
);
const ReportsPage = lazy(() =>
  import("./pages/ReportsPage").then((m) => ({ default: m.ReportsPage }))
);
const StudentEntryPage = lazy(() =>
  import("./pages/StudentEntryPage").then((m) => ({ default: m.StudentEntryPage }))
);
const StudentsPage = lazy(() =>
  import("./pages/StudentsPage").then((m) => ({ default: m.StudentsPage }))
);
const StudentProfilePage = lazy(() =>
  import("./pages/StudentProfilePage").then((m) => ({ default: m.StudentProfilePage }))
);
const AiResultsPage = lazy(() =>
  import("./pages/AiResultsPage").then((m) => ({ default: m.AiResultsPage }))
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
import type {
  BatchPredictionResponse,
  CohortStudentItem,
  HealthResponse,
  HorizonType,
  SinglePredictionResponse,
  StudentImprovementPlan,
} from "./types/api";

type ActiveTab =
  | "dashboard"
  | "students"
  | "entry"
  | "ai"
  | "plan"
  | "reports"
  | "sheets"
  | "alignment"
  | "settings"
  | "profile";

/* Sidebar order/labels per ChatGPT proposal, mapped to existing routes:
   Overview, Students, Data Entry, AI Results, Improvement Plans, Reports,
   Sheets Sync, Sources, Settings. */
const NAV_GROUPS: {
  heading: string;
  items: { id: ActiveTab; label: string; subtitle: string; icon: typeof LayoutDashboard }[];
}[] = [
  {
    heading: "التحليل والمتابعة",
    items: [
      { id: "dashboard", label: "نظرة عامة", subtitle: "المؤشرات ومركز نجاح الطالب", icon: LayoutDashboard },
      { id: "students", label: "الطلاب", subtitle: "جدول الطلاب وملفاتهم", icon: Users },
      { id: "entry", label: "إدخال البيانات", subtitle: "طالب جديد أو رفع ملف", icon: UserPlus },
      { id: "ai", label: "نتائج الذكاء الاصطناعي", subtitle: "ملخص منظم وتراجع مبكر وجودة بيانات", icon: Bot },
    ],
  },
  {
    heading: "التقارير والربط",
    items: [
      { id: "plan", label: "خطط التحسين", subtitle: "تدخل 3 أسابيع موجّه", icon: ClipboardList },
      { id: "reports", label: "التقارير", subtitle: "توليد ومشاركة ذكية", icon: FileText },
      { id: "sheets", label: "مزامنة Google Sheets", subtitle: "مزامنة ثنائية آمنة", icon: Sheet },
      { id: "alignment", label: "المصادر", subtitle: "مراجع علمية ومواءمة", icon: BookMarked },
      { id: "settings", label: "الإعدادات", subtitle: "حالة النظام والذكاء الاصطناعي", icon: Settings },
    ],
  },
];

const ALL_TABS = NAV_GROUPS.flatMap((g) => g.items);

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [activeHorizon, setActiveHorizon] = useState<HorizonType>("early");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthOffline, setHealthOffline] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return document.documentElement.classList.contains("dark");
    } catch {
      return false;
    }
  });

  // Lifted shared workflow state across all 6 views
  const [activePrediction, setActivePrediction] = useState<SinglePredictionResponse | null>(null);
  const [activeRawPayload, setActiveRawPayload] = useState<Record<string, unknown> | null>(null);
  const [activeImprovementPlan, setActiveImprovementPlan] =
    useState<StudentImprovementPlan | null>(null);
  const [cohortStudents, setCohortStudents] = useState<CohortStudentItem[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<CohortStudentItem | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [semester, setSemester] = useState("الفصل الدراسي الأول");

  useEffect(() => {
    apiClient
      .getHealth()
      .then((res) => {
        setHealth(res);
        setHealthOffline(false);
      })
      .catch(() => {
        setHealth(null);
        setHealthOffline(true);
      });

    // Auto-sync: pull students entered in Google Sheets, score them so they
    // appear across the site, then write processed results back to the sheet.
    const sheetId =
      (import.meta.env.VITE_SHEET_ID as string | undefined) ||
      "1YaiJkLeg4pSjKQZGRoCslhky-aAjHqybU38O2kSeFL8";
    (async () => {
      try {
        const imported = await apiClient.importFromSheets({
          sheet_id: sheetId,
          worksheet_name: "Students",
          credentials_json: null,
          horizon: "early",
          allow_fallback: false,
        });
        if (imported.records.length === 0) return;
        const scored = await apiClient.predictBatch("early", imported.records);
        const recordById = new Map(
          imported.records.map((rec) => [String(rec.student_id ?? ""), rec])
        );
        const items: CohortStudentItem[] = scored.results.map((r) => ({
          ...r,
          source_origin: "google_sheets" as const,
          raw_payload: {
            ...(recordById.get(r.student_id) ?? {}),
            ...(r.features ?? {}),
            student_id: r.student_id,
          },
        }));
        setCohortStudents((prev) => {
          const map = new Map<string, CohortStudentItem>();
          for (const item of prev) map.set(`${item.student_id}-${item.subject}`, item);
          for (const item of items) map.set(`${item.student_id}-${item.subject}`, item);
          return Array.from(map.values());
        });
        if (scored.priority_plans.length > 0) {
          setActiveImprovementPlan(scored.priority_plans[0]);
        }
        await apiClient.exportToSheets({
          horizon: "early",
          students: imported.records,
          sheet_id: sheetId,
          worksheet_name: "AI_Intervention_Sync",
          credentials_json: null,
          format: "both",
          allow_fallback: false,
        });
      } catch {
        // Sheet auto-sync is best-effort; manual sync remains on the Sheets page.
      }
    })();
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("rs_theme", next ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  };

  const mergeIntoCohort = (incoming: CohortStudentItem[]) => {
    setCohortStudents((prev) => {
      const map = new Map<string, CohortStudentItem>();
      for (const item of prev) map.set(`${item.student_id}-${item.subject}`, item);
      for (const item of incoming) map.set(`${item.student_id}-${item.subject}`, item);
      return Array.from(map.values());
    });
  };

  const handleSinglePredicted = (
    res: SinglePredictionResponse,
    rawPayload: Record<string, unknown>
  ) => {
    setActivePrediction(res);
    setActiveRawPayload(rawPayload);
    setActiveImprovementPlan(res.improvement_plan);
    mergeIntoCohort([
      {
        student_id: res.student_id,
        subject: String(rawPayload.subject ?? "Math"),
        G1: rawPayload.G1 !== undefined ? Number(rawPayload.G1) : null,
        G2:
          activeHorizon === "late" && rawPayload.G2 !== undefined
            ? Number(rawPayload.G2)
            : null,
        absences: rawPayload.absences !== undefined ? Number(rawPayload.absences) : null,
        failures: rawPayload.failures !== undefined ? Number(rawPayload.failures) : null,
        studytime: rawPayload.studytime !== undefined ? Number(rawPayload.studytime) : null,
        risk_probability: res.risk_probability,
        risk_percent: res.risk_percent,
        risk_level: res.risk_level,
        top_risk_drivers: res.top_drivers.map((d) => d.label_ar).join("، "),
        top_drivers: res.top_drivers,
        suggested_next_step: res.improvement_plan.immediate_actions_48h[0]?.action_ar ?? "",
        source_origin: "manual",
        raw_payload: rawPayload,
      },
    ]);
  };

  const handleBatchPredicted = (
    res: BatchPredictionResponse,
    origin: "batch_upload" | "google_sheets"
  ) => {
    const items: CohortStudentItem[] = res.results.map((r) => ({
      ...r,
      source_origin: origin,
      raw_payload:
        r.features && Object.keys(r.features).length > 0
          ? { student_id: r.student_id, ...r.features }
          : undefined,
    }));
    mergeIntoCohort(items);
    if (res.priority_plans.length > 0) setActiveImprovementPlan(res.priority_plans[0]);
  };

  const handleInspectSampleStudent = async (st: CohortStudentItem) => {
    try {
      const fullFeaturesPayload =
        st.features && Object.keys(st.features).length > 0
          ? { student_id: st.student_id, ...st.features }
          : {
              student_id: st.student_id,
              subject: st.subject || "Math",
              G1: st.G1 ?? 10,
              ...(activeHorizon === "late" && st.G2 !== null ? { G2: st.G2 } : {}),
              absences: st.absences ?? 4,
              failures: st.failures ?? 0,
              studytime: st.studytime ?? 2,
            };

      const res =
        st.source_origin === "sample"
          ? await apiClient.getSampleStudentPrediction(st.student_id, activeHorizon)
          : await apiClient.predictSingle(activeHorizon, fullFeaturesPayload);

      setActivePrediction(res);
      setActiveRawPayload(fullFeaturesPayload);
      setActiveImprovementPlan(res.improvement_plan);
      setActiveTab("plan");
    } catch {
      setActiveTab("entry");
    }
  };

  const openProfile = (student: CohortStudentItem) => {
    setSelectedStudent(student);
    setActiveTab("profile");
    try {
      window.location.hash = `/students/${student.student_id}`;
    } catch {
      // hash routing is best-effort
    }
  };

  useEffect(() => {
    const fromHash = () => {
      const match = window.location.hash.match(/#\/students\/([A-Za-z0-9-]+)/);
      if (match) {
        const found = cohortStudents.find((s) => s.student_id === match[1]);
        if (found) {
          setSelectedStudent(found);
          setActiveTab("profile");
        }
      }
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [cohortStudents]);

  const highRiskCount = cohortStudents.filter(
    (s) => s.source_origin !== "sample" && s.risk_level === "High"
  ).length;

  const currentTabMeta =
    activeTab === "profile"
      ? { id: "profile" as ActiveTab, label: "ملف الطالب", subtitle: selectedStudent?.student_id ?? "", icon: Users }
      : ALL_TABS.find((t) => t.id === activeTab) ?? ALL_TABS[0];

  const selectTab = (id: ActiveTab) => {
    setActiveTab(id);
    setMobileNavOpen(false);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Minimalist Brand Mark */}
        <div className="mb-7 flex items-center gap-3 px-2 pt-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-teal-600 text-sm font-bold text-white shadow-lift dark:from-navy-700 dark:to-teal-500 dark:text-zinc-950">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              مدارس الرياض
            </p>
            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              نظام نجاح الطلاب بالذكاء الاصطناعي
            </p>
          </div>
        </div>

        {/* Grouped Editorial Navigation */}
        <nav aria-label="التنقل الرئيسي" className="space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-wide text-zinc-400 dark:text-zinc-500">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => selectTab(item.id)}
                      className={`group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-right transition ${
                        isActive
                          ? "bg-gradient-to-l from-navy-800 to-teal-600 text-white shadow-lift dark:from-navy-700 dark:to-teal-600"
                          : "text-zinc-600 hover:bg-stone-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-100"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 transition ${
                          isActive
                            ? "text-teal-100"
                            : "text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200"
                        }`}
                      />
                      <span className="truncate text-[13px] font-semibold">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Subtle Bottom Status & Governance */}
      <div className="space-y-3 border-t border-stone-200/80 pt-4 dark:border-zinc-800">
        <div
          role="status"
          aria-live="polite"
          title={`API: ${API_BASE_URL}`}
          className="flex items-center gap-2 px-2 text-xs text-zinc-600 dark:text-zinc-400"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              health
                ? "bg-emerald-500"
                : healthOffline
                ? "bg-rose-500"
                : "bg-amber-400"
            }`}
          />
          <span className="truncate font-medium">
            {health
              ? `متصل · v${health.version}`
              : healthOffline
              ? "الخادم غير متصل"
              : "جارٍ التحقق..."}
          </span>
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-white/70 px-2.5 py-2 text-[11px] leading-relaxed text-zinc-500 ring-1 ring-stone-200/70 dark:bg-zinc-900/60 dark:text-zinc-400 dark:ring-zinc-800">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span>بيانات UCI لإثبات المفهوم فقط — القرار بيد المرشد (PDPL).</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)] transition-colors duration-200">
      <a href="#main-content" className="skip-link">
        تخطي إلى المحتوى الرئيسي
      </a>

      <div className="flex min-h-screen">
        {/* Desktop Sticky Right-Hand RTL Sidebar */}
        <aside className="no-print hidden w-64 shrink-0 border-l border-stone-200/90 bg-[var(--surface-sidebar)] lg:sticky lg:top-0 lg:block lg:h-screen dark:border-zinc-800">
          {SidebarContent}
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-zinc-950/30 backdrop-blur-[1px]"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 h-full w-64 border-l border-stone-200 bg-[var(--surface-sidebar)] shadow-xl dark:border-zinc-800">
              <button
                type="button"
                aria-label="إغلاق القائمة"
                onClick={() => setMobileNavOpen(false)}
                className="absolute left-3 top-3 rounded-lg p-1.5 text-zinc-500 hover:bg-stone-200/70 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
              {SidebarContent}
            </aside>
          </div>
        )}

        {/* Right Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Calm Frosted Top Utility Bar */}
          <header className="no-print sticky top-0 z-30 border-b border-stone-200/80 bg-[var(--surface-canvas)]/85 backdrop-blur-md dark:border-zinc-800">
            <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  aria-label="فتح القائمة"
                  onClick={() => setMobileNavOpen(true)}
                  className="inline-flex rounded-lg border border-stone-200 p-2 text-zinc-600 hover:bg-white lg:hidden dark:border-zinc-800 dark:text-zinc-300"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {currentTabMeta.label}
                  </h1>
                  <p className="hidden truncate text-xs text-zinc-500 sm:block dark:text-zinc-400">
                    {currentTabMeta.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {/* Topbar per proposal: school, semester, search, notifications, avatar */}
                <span className="hidden items-center gap-2 rounded-btn bg-navy-900 px-3 py-2 text-xs font-bold text-white xl:inline-flex">
                  <GraduationCap className="h-4 w-4 text-teal-500" /> مدارس الرياض
                </span>
                <select
                  aria-label="الفصل الدراسي"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="hidden rounded-btn border border-[#e5eaf1] bg-white px-2.5 py-2 text-xs font-bold text-navy-900 md:block"
                >
                  <option>الفصل الدراسي الأول</option>
                  <option>الفصل الدراسي الثاني</option>
                  <option>الفصل الدراسي الثالث</option>
                </select>
                <div className="relative hidden md:block">
                  <Search className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                  <input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (e.target.value.trim()) setActiveTab("students");
                    }}
                    placeholder="ابحث عن طالب…"
                    aria-label="بحث عن طالب"
                    className="w-44 rounded-btn border border-[#e5eaf1] bg-white py-2 pl-2.5 pr-9 text-xs outline-none transition focus:w-56 focus:border-teal-600"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("students")}
                  aria-label={`الإشعارات: ${highRiskCount} طالبًا بخطورة عالية`}
                  title={`${highRiskCount} طالبًا بخطورة عالية يحتاج متابعة`}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-btn border border-[#e5eaf1] bg-white text-navy-900 hover:text-teal-700"
                >
                  <Bell className="h-4 w-4" />
                  {highRiskCount > 0 && (
                    <span className="absolute -left-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white ltr-num">
                      {highRiskCount}
                    </span>
                  )}
                </button>
                <span
                  aria-label="حساب المرشد"
                  title="المرشد الطلابي"
                  className="flex h-9 w-9 items-center justify-center rounded-btn bg-gradient-to-br from-navy-900 to-teal-600 text-xs font-extrabold text-white"
                >
                  مر
                </span>
                {/* Clean Editorial Segmented Control */}
                <div
                  role="group"
                  aria-label="أفق التنبؤ"
                  className="inline-flex rounded-xl border border-stone-200 bg-stone-100/80 p-0.5 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <button
                    type="button"
                    aria-pressed={activeHorizon === "early"}
                    onClick={() => setActiveHorizon("early")}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      activeHorizon === "early"
                        ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                        : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    مبكر <span className="ltr-num text-[11px] opacity-75">G1</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={activeHorizon === "late"}
                    onClick={() => setActiveHorizon("late")}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      activeHorizon === "late"
                        ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                        : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    متأخر <span className="ltr-num text-[11px] opacity-75">G1+G2</span>
                  </button>
                </div>

                {/* Minimal Theme Toggle */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isDark ? "الوضع النهاري" : "الوضع الليلي"}
                  title={isDark ? "الوضع النهاري" : "الوضع الليلي"}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-zinc-600 transition hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </header>

          {/* Main Workspace */}
          <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8">
            <Suspense
              fallback={
                <div className="editorial-card flex items-center justify-center p-12 text-sm font-medium text-zinc-500">
                  جارٍ تحميل الصفحة...
                </div>
              }
            >
              {activeTab === "dashboard" && (
                <DashboardPage
                  activeHorizon={activeHorizon}
                  cohortStudents={cohortStudents}
                  onInspectStudent={handleInspectSampleStudent}
                  onOpenProfile={openProfile}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === "entry" && (
                <StudentEntryPage
                  activeHorizon={activeHorizon}
                  onSinglePredicted={handleSinglePredicted}
                  onBatchPredicted={handleBatchPredicted}
                  onOpenPlan={(res, rawPayload) => {
                    setActivePrediction(res);
                    if (rawPayload) {
                      setActiveRawPayload(rawPayload);
                    }
                    setActiveImprovementPlan(res.improvement_plan);
                    setActiveTab("plan");
                  }}
                />
              )}

              {activeTab === "plan" && (
                <ImprovementPlanPage
                  activePrediction={activePrediction}
                  activePlan={activeImprovementPlan}
                  onNavigateEntry={() => setActiveTab("entry")}
                />
              )}

              {activeTab === "reports" && (
                <ReportsPage
                  activeHorizon={activeHorizon}
                  activePrediction={activePrediction}
                  activeRawPayload={activeRawPayload}
                  cohortStudents={cohortStudents}
                />
              )}

              {activeTab === "sheets" && (
                <GoogleSheetsPage
                  activeHorizon={activeHorizon}
                  cohortStudents={cohortStudents}
                  onImportedAndScored={handleBatchPredicted}
                />
              )}

              {activeTab === "students" && (
                <StudentsPage
                  cohortStudents={cohortStudents}
                  searchQuery={searchQuery}
                  onOpenProfile={openProfile}
                  onOpenPlan={handleInspectSampleStudent}
                />
              )}

              {activeTab === "profile" && (
                <StudentProfilePage
                  student={selectedStudent}
                  onBack={() => setActiveTab("students")}
                  onOpenPlan={handleInspectSampleStudent}
                  onOpenReports={() => setActiveTab("reports")}
                />
              )}

              {activeTab === "ai" && (
                <AiResultsPage
                  activeHorizon={activeHorizon}
                  cohortStudents={cohortStudents}
                  onOpenProfile={openProfile}
                />
              )}

              {activeTab === "settings" && <SettingsPage />}

              {activeTab === "alignment" && <AlignmentSourcesPage />}
            </Suspense>
          </main>
        </div>
      </div>
    </div>
  );
}
