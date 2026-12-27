import { Suspense, lazy, useEffect, useState } from "react";
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Bot,
  ClipboardList,
  FileText,
  Download,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Play,
  Presentation,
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
import { useAuth } from "./auth/AuthContext";
import { classLabelAr, roleLabelAr } from "./lib/arabic";
import { NotificationsCenter } from "./components/NotificationsCenter";
import { PresentationTour } from "./components/PresentationTour";
import { LogoLockup, LogoMark } from "./components/Logo";
import { BRAND } from "./lib/brand";
import { studentClass } from "./components/widgets";
import { useInstallPrompt } from "./pwa";
import type { UserRole } from "./types/api";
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
const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const VerifyReportPage = lazy(() =>
  import("./pages/VerifyReportPage").then((m) => ({ default: m.VerifyReportPage }))
);
const TeacherPage = lazy(() =>
  import("./pages/TeacherPage").then((m) => ({ default: m.TeacherPage }))
);
const SourcesPage = lazy(() =>
  import("./pages/SourcesPage").then((m) => ({ default: m.SourcesPage }))
);
const ModelEvaluationPage = lazy(() =>
  import("./pages/ModelEvaluationPage").then((m) => ({ default: m.ModelEvaluationPage }))
);
const MethodologyPage = lazy(() =>
  import("./pages/MethodologyPage").then((m) => ({ default: m.MethodologyPage }))
);
const AuditLogPage = lazy(() =>
  import("./pages/AuditLogPage").then((m) => ({ default: m.AuditLogPage }))
);
const ArchitecturePage = lazy(() =>
  import("./pages/ArchitecturePage").then((m) => ({ default: m.ArchitecturePage }))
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
  | "teacher"
  | "entry"
  | "ai"
  | "plan"
  | "reports"
  | "sheets"
  | "sources"
  | "evaluation"
  | "architecture"
  | "methodology"
  | "audit"
  | "settings"
  | "profile";

/* Sidebar order/labels per ChatGPT proposal, mapped to existing routes:
   Overview, Students, Data Entry, AI Results, Improvement Plans, Reports,
   Sheets Sync, Sources, Settings. */
interface NavItem {
  id: ActiveTab;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}

const STAFF: UserRole[] = ["admin", "teacher", "counselor"];

const NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: "التحليل والمتابعة",
    items: [
      { id: "dashboard", label: "نظرة عامة", subtitle: "المؤشرات ومركز نجاح الطالب", icon: LayoutDashboard, roles: STAFF },
      { id: "students", label: "الطلاب", subtitle: "جدول الطلاب وملفاتهم", icon: Users, roles: STAFF },
      { id: "teacher", label: "لوحة المعلم", subtitle: "فصلي: خطورة عالية وخطط مستحقة", icon: Presentation, roles: ["admin", "teacher"] },
      { id: "entry", label: "إدخال البيانات", subtitle: "طالب جديد أو رفع ملف", icon: UserPlus, roles: ["admin", "teacher"] },
      { id: "ai", label: "نتائج الذكاء الاصطناعي", subtitle: "ملخص منظم وتراجع مبكر وجودة بيانات", icon: Bot, roles: STAFF },
    ],
  },
  {
    heading: "التقارير والربط",
    items: [
      { id: "plan", label: "خطط التحسين", subtitle: "تدخل 3 أسابيع موجّه", icon: ClipboardList, roles: STAFF },
      { id: "reports", label: "التقارير", subtitle: "توليد ومشاركة ذكية", icon: FileText, roles: STAFF },
      { id: "sheets", label: "مزامنة جداول بيانات جوجل", subtitle: "مزامنة ثنائية آمنة", icon: Sheet, roles: ["admin"] },
      { id: "sources", label: "المصادر", subtitle: "مراجع أساسية منتقاة", icon: BookMarked, roles: STAFF },
      { id: "settings", label: "الإعدادات", subtitle: "حالة النظام والذكاء الاصطناعي", icon: Settings, roles: STAFF },
    ],
  },
  {
    heading: "الجودة والبحث",
    items: [
      { id: "evaluation", label: "تقييم النموذج", subtitle: "الأداء والعدالة وأثر التدخلات", icon: BarChart3, roles: STAFF },
      { id: "methodology", label: "المنهجية والحدود", subtitle: "بيان منهجي قابل للطباعة", icon: BookOpen, roles: STAFF },
      { id: "architecture", label: "معمارية النظام", subtitle: "المكونات والأمان وحدود الاستضافة", icon: Network, roles: STAFF },
      { id: "audit", label: "سجل التدقيق", subtitle: "من فعل ماذا ومتى", icon: History, roles: ["admin"] },
    ],
  },
];

const ALL_TABS = NAV_GROUPS.flatMap((g) => g.items);

const TAB_IDS: ActiveTab[] = [...ALL_TABS.map((t) => t.id), "profile"];

/** Public verify route: returns the report number ("" for #/verify) or null. */
function parseVerifyHash(): string | null {
  const match = window.location.hash.match(/^#\/verify(?:\/(.+))?$/);
  if (!match) return null;
  return match[1] ? decodeURIComponent(match[1]) : "";
}

function parseTabHash(): ActiveTab {
  const match = window.location.hash.match(/^#\/([a-z]+)$/);
  if (match && TAB_IDS.includes(match[1] as ActiveTab)) return match[1] as ActiveTab;
  if (/^#\/students\//.test(window.location.hash)) return "profile";
  return "dashboard";
}

export default function App() {
  const { user, logout, canWrite, isDemo } = useAuth();
  const { canInstall, promptInstall } = useInstallPrompt();
  const [verifyNumber, setVerifyNumber] = useState<string | null>(() => parseVerifyHash());
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => parseTabHash());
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
  const [tourOpen, setTourOpen] = useState(false);
  const [tourReturnTab, setTourReturnTab] = useState<ActiveTab>("dashboard");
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
  }, []);

  const userKey = user ? `${user.role}:${user.email}:${user.demo ? "demo" : "auth"}` : "";
  useEffect(() => {
    if (!user) return;
    // Auto-sync: pull students entered in Google Sheets, score them so they
    // appear across the site, then write processed results back to the sheet.
    const sheetId =
      (import.meta.env.VITE_SHEET_ID as string | undefined) ||
      "1YaiJkLeg4pSjKQZGRoCslhky-aAjHqybU38O2kSeFL8";
    (async () => {
      try {
        const imported = await apiClient.importFromSheets({
          sheet_id: sheetId,
          worksheet_name: "الطلاب",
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
          worksheet_name: "نتائج_الذكاء_الاصطناعي",
          credentials_json: null,
          format: "both",
          allow_fallback: false,
        });
      } catch {
        // Sheet auto-sync is best-effort; manual sync remains on the Sheets page.
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKey]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("sanad_theme", next ? "dark" : "light");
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

  const handleInspectSampleStudent = async (
    st: CohortStudentItem,
    navigate = true
  ) => {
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
      if (navigate) setActiveTab("plan");
    } catch {
      if (navigate) setActiveTab("entry");
    }
  };

  const openProfile = (student: CohortStudentItem) => {
    if (user?.role === "parent" && student.student_id !== user.student_id) return;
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
      setVerifyNumber(parseVerifyHash());
      const match = window.location.hash.match(/#\/students\/([A-Za-z0-9-]+)/);
      if (match) {
        const found = cohortStudents.find((s) => s.student_id === match[1]);
        if (found && !(user?.role === "parent" && found.student_id !== user.student_id)) {
          setSelectedStudent(found);
          setActiveTab("profile");
        }
        return;
      }
      if (/^#\/(login|verify)/.test(window.location.hash)) return;
      setActiveTab(parseTabHash());
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [cohortStudents, user]);

  // Role-filtered cohort: parent = own child only, teacher = own class.
  const visibleCohort = !user
    ? []
    : user.role === "parent"
      ? cohortStudents.filter((s) => s.student_id === user.student_id)
      : user.role === "teacher" && user.class_name?.trim()
        ? cohortStudents.filter((s) => studentClass(s) === user.class_name?.trim())
        : cohortStudents;

  // Parent lands on (and stays on) their child's profile; other roles are
  // bounced off tabs their role cannot see.
  useEffect(() => {
    if (!user) return;
    if (user.role === "parent") {
      if (activeTab !== "profile") setActiveTab("profile");
      const own = cohortStudents.find((s) => s.student_id === user.student_id);
      if (own && selectedStudent?.student_id !== own.student_id) setSelectedStudent(own);
      return;
    }
    if (activeTab !== "profile") {
      const meta = ALL_TABS.find((t) => t.id === activeTab);
      if (meta && !meta.roles.includes(user.role)) setActiveTab("dashboard");
    }
  }, [user, activeTab, cohortStudents, selectedStudent]);

  useEffect(() => {
    document.title =
      verifyNumber !== null
        ? `التحقق من تقرير — ${BRAND.name}`
        : !user
          ? `تسجيل الدخول — ${BRAND.name}`
          : `${ALL_TABS.find((tab) => tab.id === activeTab)?.label ?? "ملف الطالب"} — ${BRAND.name}`;
  }, [activeTab, user, verifyNumber]);

  const currentTabMeta =
    activeTab === "profile"
      ? { id: "profile" as ActiveTab, label: "ملف الطالب", subtitle: selectedStudent?.student_id ?? "", icon: Users }
      : ALL_TABS.find((t) => t.id === activeTab) ?? ALL_TABS[0];

  const selectTab = (id: ActiveTab) => {
    setActiveTab(id);
    setMobileNavOpen(false);
    try {
      window.location.hash =
        id === "profile" && selectedStudent
          ? `/students/${selectedStudent.student_id}`
          : `/${id}`;
    } catch {
      // hash routing is best-effort
    }
  };

  const startTour = () => {
    setTourReturnTab(activeTab === "profile" ? "students" : activeTab);
    setMobileNavOpen(false);
    setTourOpen(true);
  };

  const endTour = () => {
    setTourOpen(false);
    selectTab(tourReturnTab);
  };

  const handleLogout = () => {
    logout();
    setCohortStudents([]);
    setSelectedStudent(null);
    setActivePrediction(null);
    setActiveImprovementPlan(null);
    setActiveTab("dashboard");
    setMobileNavOpen(false);
    setTourOpen(false);
    try {
      window.location.hash = "/login";
    } catch {
      // ignore
    }
  };

  const navGroups = !user
    ? []
    : user.role === "parent"
      ? [
          {
            heading: "متابعة ابني",
            items: [
              {
                id: "profile" as ActiveTab,
                label: "ملف ابني",
                subtitle: "تقدمه ودرجاته وخطة تحسينه",
                icon: Users,
                roles: ["parent"] as UserRole[],
              },
            ],
          },
        ]
      : NAV_GROUPS.map((group) => ({
          ...group,
          items: group.items.filter((item) => item.roles.includes(user.role)),
        })).filter((group) => group.items.length > 0);

  // Public verify page and login gate (all hooks above this point).
  if (verifyNumber !== null) {
    return (
      <Suspense fallback={<div className="p-12 text-center text-sm">جارٍ التحميل…</div>}>
        <VerifyReportPage reportNumber={verifyNumber} />
      </Suspense>
    );
  }
  if (!user) {
    return (
      <Suspense fallback={<div className="p-12 text-center text-sm">جارٍ التحميل…</div>}>
        <LoginPage />
      </Suspense>
    );
  }

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Minimalist Brand Mark */}
        <div className="mb-7 px-2 pt-1">
          <LogoLockup markClassName="h-11 w-11" nameClassName="text-xl" />
          <p className="mt-1 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            نظام نجاح الطلاب والإنذار المبكر بالذكاء الاصطناعي
          </p>
        </div>

        {/* Grouped Editorial Navigation */}
        <nav aria-label="التنقل الرئيسي" className="space-y-6">
          {navGroups.map((group) => (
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
        <div className="px-2 text-xs">
          <p className="truncate font-extrabold text-zinc-800 dark:text-zinc-100">
            {user.name?.trim() || user.email || roleLabelAr(user.role)}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
            {roleLabelAr(user.role)}
            {user.class_name ? ` · فصل ${classLabelAr(user.class_name)}` : ""}
            {isDemo && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 ring-1 ring-amber-200">
                وضع تجريبي
              </span>
            )}
          </p>
        </div>
        <div
          role="status"
          aria-live="polite"
          title={`عنوان الخادم: ${API_BASE_URL}`}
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
              ? `متصل · الإصدار ${health.version}`
              : healthOffline
              ? "الخادم غير متصل"
              : "جارٍ التحقق..."}
          </span>
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-white/70 px-2.5 py-2 text-[11px] leading-relaxed text-zinc-500 ring-1 ring-stone-200/70 dark:bg-zinc-900/60 dark:text-zinc-400 dark:ring-zinc-800">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span>بيانات مرجعية لإثبات المفهوم فقط — القرار بيد المرشد، وفق نظام حماية البيانات الشخصية.</span>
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
                {/* Topbar: brand, semester, search, notifications, avatar */}
                <span className="hidden items-center gap-2 rounded-btn bg-navy-900 px-3 py-2 text-xs font-bold text-white xl:inline-flex">
                  <LogoMark className="h-5 w-5" /> {BRAND.name}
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
                {user.role !== "parent" && (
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
                )}
                {user.role !== "parent" && (
                  <button
                    type="button"
                    onClick={startTour}
                    aria-label="بدء جولة عرض تقديمي"
                    title="جولة عرض تقديمي على بيانات الدفعة الحالية"
                    className="inline-flex h-9 items-center gap-1.5 rounded-btn bg-gradient-to-l from-navy-900 to-teal-600 px-3 text-xs font-extrabold text-white hover:brightness-110"
                  >
                    <Play className="h-4 w-4 -scale-x-100" aria-hidden />
                    <span className="hidden sm:inline">جولة عرض</span>
                  </button>
                )}
                <NotificationsCenter cohortStudents={visibleCohort} onOpenProfile={openProfile} />
                {canInstall && (
                  <button
                    type="button"
                    onClick={() => void promptInstall()}
                    aria-label="تثبيت التطبيق"
                    title="تثبيت التطبيق على هذا الجهاز"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-btn border border-[#e5eaf1] bg-white text-navy-900 hover:text-teal-700"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )}
                <span
                  aria-label={`الحساب: ${roleLabelAr(user.role)}`}
                  title={`${user.name?.trim() || user.email} — ${roleLabelAr(user.role)}${isDemo ? " (تجريبي)" : ""}`}
                  className="flex h-9 items-center gap-2 rounded-btn bg-gradient-to-br from-navy-900 to-teal-600 px-2.5 text-xs font-extrabold text-white"
                >
                  {(user.name?.trim() || roleLabelAr(user.role)).slice(0, 2)}
                  <span className="hidden max-w-28 truncate xl:inline">
                    {user.name?.trim() || roleLabelAr(user.role)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="تسجيل الخروج"
                  title="تسجيل الخروج"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-btn border border-[#e5eaf1] bg-white text-navy-900 hover:border-rose-300 hover:text-rose-700"
                >
                  <LogOut className="h-4 w-4 -scale-x-100" />
                </button>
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
                    التنبؤ المبكر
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
                    التنبؤ المتأخر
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
                  cohortStudents={visibleCohort}
                  canWrite={canWrite}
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
                  cohortStudents={visibleCohort}
                  canWrite={canWrite}
                />
              )}

              {activeTab === "teacher" && (
                <TeacherPage
                  cohortStudents={visibleCohort}
                  className={user.class_name}
                  isAdminView={user.role === "admin"}
                  onOpenProfile={openProfile}
                  onOpenPlan={handleInspectSampleStudent}
                  onNavigateTab={(tab) => selectTab(tab)}
                />
              )}

              {activeTab === "sheets" && (
                <GoogleSheetsPage
                  activeHorizon={activeHorizon}
                  cohortStudents={visibleCohort}
                  onImportedAndScored={handleBatchPredicted}
                />
              )}

              {activeTab === "students" && (
                <StudentsPage
                  cohortStudents={visibleCohort}
                  searchQuery={searchQuery}
                  onOpenProfile={openProfile}
                  onOpenPlan={handleInspectSampleStudent}
                />
              )}

              {activeTab === "profile" &&
                (user.role === "parent" && !selectedStudent ? (
                  <div className="editorial-card p-10 text-center">
                    <p className="text-base font-extrabold text-navy-900">
                      جارٍ تحميل ملف ابنك…
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#64748b]">
                      إن لم يظهر الملف خلال لحظات، فقد لا يكون حسابك مرتبطًا بملف طالب
                      بعد — تواصل مع إدارة المدرسة لربط بريدك بملف ابنك
                      {user.student_id ? (
                        <>
                          {" "}
                          (<span className="ltr-num font-bold">{user.student_id}</span>)
                        </>
                      ) : (
                        ""
                      )}
                      .
                    </p>
                  </div>
                ) : (
                  <StudentProfilePage
                    student={selectedStudent}
                    onBack={() => selectTab("students")}
                    onOpenPlan={handleInspectSampleStudent}
                    onOpenReports={() => selectTab("reports")}
                    canWrite={canWrite}
                    isParent={user.role === "parent"}
                    horizon={activeHorizon}
                  />
                ))}

              {activeTab === "ai" && (
                <AiResultsPage
                  activeHorizon={activeHorizon}
                  cohortStudents={visibleCohort}
                  onOpenProfile={openProfile}
                />
              )}

              {activeTab === "sources" && <SourcesPage />}

              {activeTab === "evaluation" && (
                <ModelEvaluationPage
                  cohortStudents={visibleCohort}
                  isAdmin={user.role === "admin"}
                />
              )}

              {activeTab === "methodology" && <MethodologyPage />}

              {activeTab === "architecture" && <ArchitecturePage />}

              {activeTab === "audit" && user.role === "admin" && <AuditLogPage />}

              {activeTab === "settings" && (
                <SettingsPage
                  canRunMonthly={user.role === "admin"}
                  isAdmin={user.role === "admin"}
                  cohortStudents={visibleCohort}
                />
              )}

            </Suspense>
          </main>
        </div>
      </div>

      {tourOpen && user.role !== "parent" && (
        <PresentationTour
          cohortStudents={visibleCohort}
          onNavigateTab={(tab) => selectTab(tab)}
          onOpenProfile={openProfile}
          onPreparePlan={(student) => void handleInspectSampleStudent(student, false)}
          onClose={endTour}
        />
      )}
    </div>
  );
}
