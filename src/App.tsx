import React, { Suspense, lazy, useEffect, useState } from "react";
import {
  BarChart3,
  BellRing,
  BookMarked,
  Building2,
  BookOpen,
  Bot,
  CalendarDays,
  ClipboardList,
  KanbanSquare,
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
  UserCircle,
  UserCog,
  UserPlus,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { API_BASE_URL, apiClient } from "./api/client";
import { useAuth } from "./auth/AuthContext";
import { classLabelAr, roleLabelAr } from "./lib/arabic";
import { NotificationsCenter } from "./components/NotificationsCenter";
import { PresentationTour } from "./components/PresentationTour";
import { LogoLockup } from "./components/Logo";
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
const LandingPage = lazy(() =>
  import("./pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);
const VerifyReportPage = lazy(() =>
  import("./pages/VerifyReportPage").then((m) => ({ default: m.VerifyReportPage }))
);
const CalendarPage = lazy(() =>
  import("./pages/CalendarPage").then((m) => ({ default: m.CalendarPage }))
);
const KanbanPage = lazy(() =>
  import("./pages/KanbanPage").then((m) => ({ default: m.KanbanPage }))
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
const AdminUsersPage = lazy(() =>
  import("./pages/AdminUsersPage").then((m) => ({ default: m.AdminUsersPage }))
);
const AutomationPage = lazy(() =>
  import("./pages/AutomationPage").then((m) => ({ default: m.AutomationPage }))
);
const MyProfilePage = lazy(() =>
  import("./pages/MyProfilePage").then((m) => ({ default: m.MyProfilePage }))
);
const NotificationsPage = lazy(() =>
  import("./pages/NotificationsPage").then((m) => ({ default: m.NotificationsPage }))
);
const StructurePage = lazy(() =>
  import("./pages/StructurePage").then((m) => ({ default: m.StructurePage }))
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
  | "users"
  | "automation"
  | "settings"
  | "calendar"
  | "kanban"
  | "myprofile"
  | "notifications"
  | "structure"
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
const ALL_ROLES: UserRole[] = ["admin", "teacher", "counselor", "parent"];

const NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: "التحليل والمتابعة",
    items: [
      { id: "myprofile", label: "ملفي الشخصي", subtitle: "حسابي ومهامي واختصاراتي", icon: UserCircle, roles: ALL_ROLES },
      { id: "dashboard", label: "نظرة عامة", subtitle: "مؤشرات ومركز النجاح", icon: LayoutDashboard, roles: STAFF },
      { id: "students", label: "الطلاب", subtitle: "جدول وملفات الطلاب", icon: Users, roles: STAFF },
      { id: "teacher", label: "لوحة المعلم", subtitle: "خطورة عالية وخطط", icon: Presentation, roles: ["admin", "teacher"] },
      { id: "entry", label: "إدخال البيانات", subtitle: "طالب جديد / رفع ملف", icon: UserPlus, roles: ["admin", "teacher"] },
      { id: "ai", label: "التنبيهات المبكرة", subtitle: "من تراجع ولماذا", icon: Bot, roles: STAFF },
      { id: "notifications", label: "الإشعارات", subtitle: "تنبيهات حسب دورك", icon: BellRing, roles: ALL_ROLES },
    ],
  },
  {
    heading: "التقارير والربط",
    items: [
      { id: "kanban", label: "لوحة كانبان", subtitle: "تدخلات ومتابعات", icon: KanbanSquare, roles: STAFF },
      { id: "calendar", label: "التقويم", subtitle: "مواعيد المتابعات", icon: CalendarDays, roles: STAFF },
      { id: "plan", label: "خطط التحسين", subtitle: "تدخل 3 أسابيع", icon: ClipboardList, roles: STAFF },
      { id: "reports", label: "التقارير", subtitle: "توليد ومشاركة", icon: FileText, roles: STAFF },
      { id: "sheets", label: "مزامنة جداول بيانات جوجل", subtitle: "مزامنة آمنة", icon: Sheet, roles: ["admin"] },
      { id: "sources", label: "المصادر", subtitle: "مراجع منتقاة", icon: BookMarked, roles: STAFF },
      { id: "users", label: "إدارة المستخدمين والصلاحيات", subtitle: "الأدوار ونطاق الوصول", icon: UserCog, roles: ["admin"] },
      { id: "automation", label: "الأتمتة", subtitle: "خطوط تشغيل واعتمادات", icon: Workflow, roles: ["admin", "counselor"] },
      { id: "structure", label: "هيكل المدرسة", subtitle: "صفوف وفصول ومعلمون", icon: Building2, roles: STAFF },
      { id: "settings", label: "الإعدادات", subtitle: "حالة النظام", icon: Settings, roles: STAFF },
    ],
  },
  {
    heading: "الجودة والبحث",
    items: [
      { id: "evaluation", label: "دقة النظام", subtitle: "أداء مبسّط", icon: BarChart3, roles: STAFF },
      { id: "methodology", label: "كيف يعمل النظام؟", subtitle: "شرح مبسّط", icon: BookOpen, roles: STAFF },
      { id: "architecture", label: "مكونات النظام", subtitle: "بنية وأمان", icon: Network, roles: STAFF },
      { id: "audit", label: "سجل النشاط", subtitle: "من فعل ماذا ومتى", icon: History, roles: ["admin"] },
    ],
  },
];

const ALL_TABS = NAV_GROUPS.flatMap((g) => g.items);

const TAB_IDS: ActiveTab[] = [...ALL_TABS.map((t) => t.id), "profile"];

/** Public verify route: returns the report number ("" for #/verify) or null. */
function parseVerifyHash(): string | null {
  const match = window.location.hash.match(/^#\/verify(?:\/(.+))?$/);
  if (!match) return null;
  if (!match[1]) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    // Malformed percent-encoding in a shared link must not crash the app.
    return match[1];
  }
}

/** Skip links must not rewrite the hash route (that would bounce tabs). */
function skipToContent(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
  e.preventDefault();
  const el = document.getElementById(id);
  if (el) {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "start" });
  }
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
  const [showLogin, setShowLogin] = useState<boolean>(
    () => window.location.hash === "#/login"
  );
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

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileNavOpen]);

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
      if (window.location.hash === "#main-content" || window.location.hash === "#landing-main") return;
      setVerifyNumber(parseVerifyHash());
      setShowLogin(window.location.hash === "#/login");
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
      if (activeTab !== "profile" && activeTab !== "myprofile" && activeTab !== "notifications") setActiveTab("profile");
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
          ? showLogin
            ? `تسجيل الدخول — ${BRAND.name}`
            : `${BRAND.name} — نظام نجاح الطلاب والإنذار المبكر`
          : `${ALL_TABS.find((tab) => tab.id === activeTab)?.label ?? "ملف الطالب"} — ${BRAND.name}`;
  }, [activeTab, user, verifyNumber, showLogin]);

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
      window.location.hash = "/";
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
              {
                id: "myprofile" as ActiveTab,
                label: "ملفي الشخصي",
                subtitle: "حسابي ونطاق وصولي",
                icon: UserCircle,
                roles: ["parent"] as UserRole[],
              },
              {
                id: "notifications" as ActiveTab,
                label: "الإشعارات",
                subtitle: "تنبيهات تخص ابني",
                icon: BellRing,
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
      <Suspense fallback={<div className="p-12 text-center text-base">جارٍ التحميل…</div>}>
        {showLogin ? <LoginPage /> : <LandingPage />}
      </Suspense>
    );
  }

  const SidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-navy-900 via-navy-900 to-[#0a1e3d] text-white">
      <div className="px-5 pb-1 pt-4">
        <LogoLockup light markClassName="h-10 w-10" nameClassName="text-xl" />
      </div>

      <nav aria-label="التنقل الرئيسي" className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3">
        {navGroups.map((group) => (
          <div key={group.heading}>
            <p className="mb-1 px-3 text-xs font-extrabold text-teal-200/70">
              {group.heading}
            </p>
            <div className="space-y-1.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => selectTab(item.id)}
                    className={`group relative flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-1.5 text-right transition ${
                      isActive
                        ? "bg-gradient-to-l from-teal-600/90 to-navy-600 text-white shadow-glow"
                        : "text-white/80 hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    {isActive && (
                      <span aria-hidden className="absolute right-0 top-1/2 h-8 w-1 -translate-y-1/2 rounded-full bg-gold-400" />
                    )}
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition ${
                        isActive ? "bg-white/18 text-white" : "bg-white/6 text-teal-200 group-hover:bg-white/12"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-extrabold leading-snug">{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Compact status chip: identity + role + connection in one row.
          The privacy note stays available via tooltip and screen readers. */}
      <div className="border-t border-white/12 px-3 py-2">
        <div
          title={`بيانات مرجعية لإثبات المفهوم فقط — القرار بيد المرشد، وفق نظام حماية البيانات الشخصية. · عنوان الخادم: ${API_BASE_URL}`}
          className="sanad-status-chip relative flex min-h-[52px] items-center gap-2.5 overflow-hidden rounded-xl bg-gradient-to-l from-white/[0.09] via-white/[0.05] to-teal-500/[0.14] px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_14px_30px_-18px_rgba(0,0,0,0.85)] ring-1 ring-white/10"
        >
          <span aria-hidden className="anim-aurora pointer-events-none absolute -left-8 -top-12 h-28 w-28 rounded-full bg-teal-400/20 blur-2xl" />
          <span aria-hidden className="pointer-events-none absolute -bottom-14 right-10 h-24 w-24 rounded-full bg-gold-400/10 blur-2xl" />
          <span aria-hidden className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-l from-transparent via-gold-400/60 to-transparent" />

          {/* Animated 3D prism emblem (fixed 44px stage: no layout shift) */}
          <span aria-hidden className="sanad-prism-stage relative h-10 w-10 shrink-0">
            <span className="sanad-prism-shadow absolute bottom-0 left-1/2 h-2 w-8 rounded-full bg-black/50 blur-[3px]" />
            <span className="sanad-orbit absolute inset-0">
              <span className="absolute inset-0 rounded-full border border-teal-200/35" />
              <span className="absolute left-1/2 top-0 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-400 shadow-[0_0_8px_rgba(243,181,68,0.9)]" />
            </span>
            <span className="sanad-prism absolute left-1/2 top-1/2 -ml-[14px] -mt-[14px] h-7 w-7">
              <span className="sanad-prism-face sanad-prism-top" />
              <span className="sanad-prism-face sanad-prism-side" />
              <span className="sanad-prism-face sanad-prism-front flex items-center justify-center overflow-hidden text-white">
                <span className="sanad-prism-glint" />
                <ShieldCheck className="relative h-4 w-4" strokeWidth={2.4} />
              </span>
            </span>
          </span>

          <span className="relative min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-2">
              <span className="min-w-0 truncate text-sm font-extrabold leading-tight text-white">
                {user.name?.trim() || user.email || roleLabelAr(user.role)}
              </span>
              {isDemo && (
                <span className="shrink-0 rounded-full bg-gold-400 px-2 py-px text-[13px] font-extrabold leading-tight text-navy-950">
                  تجريبي
                </span>
              )}
            </span>
            <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[13px] font-semibold leading-tight text-white/70">
              <span className="min-w-0 truncate">
                {roleLabelAr(user.role)}
                {user.class_name ? ` · فصل ${classLabelAr(user.class_name)}` : ""}
              </span>
              <span aria-hidden className="h-1 w-1 shrink-0 rounded-full bg-white/30" />
              <span
                role="status"
                aria-live="polite"
                aria-label={
                  health
                    ? `متصل، الإصدار ${health.version}`
                    : healthOffline
                      ? "الخادم غير متصل"
                      : "جارٍ التحقق من اتصال الخادم"
                }
                className="flex shrink-0 items-center gap-1.5 font-bold text-white/90"
              >
                <span aria-hidden className="relative h-2 w-2 shrink-0">
                  {health && (
                    <span className="sanad-status-halo absolute inset-0 rounded-full bg-teal-400" />
                  )}
                  <span
                    className={`absolute inset-0 rounded-full ${
                      health ? "bg-teal-400" : healthOffline ? "bg-rose-400" : "bg-gold-400"
                    }`}
                  />
                </span>
                <span>
                  {health ? (
                    <>
                      متصل ·{" "}
                      <span dir="ltr" className="ltr-num">
                        v{health.version}
                      </span>
                    </>
                  ) : healthOffline ? (
                    "غير متصل"
                  ) : (
                    "جارٍ التحقق..."
                  )}
                </span>
              </span>
            </span>
          </span>
          <span className="sr-only">
            بيانات مرجعية لإثبات المفهوم فقط — القرار بيد المرشد، وفق نظام حماية البيانات الشخصية.
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)] transition-colors duration-200">
      <a href="#main-content" className="skip-link" onClick={(e) => skipToContent(e, "main-content")}>
        تخطي إلى المحتوى الرئيسي
      </a>

      <div className="flex min-h-screen">
        {/* Desktop Sticky Right-Hand RTL Sidebar */}
        <aside className="no-print hidden w-72 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
          {SidebarContent}
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-zinc-950/30 backdrop-blur-[1px]"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 h-full w-[min(320px,88vw)] shadow-2xl">
              <button
                type="button"
                aria-label="إغلاق القائمة"
                onClick={() => setMobileNavOpen(false)}
                className="absolute left-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-xl text-white/80 hover:bg-white/10"
              >
                <X className="h-6 w-6" />
              </button>
              {SidebarContent}
            </aside>
          </div>
        )}

        {/* Right Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar: 72px, radically simplified on mobile (2nd row for search/horizon) */}
          <header className="no-print sticky top-0 z-30 border-b border-[var(--border-hairline)] topbar-frost backdrop-blur-md">
            <div className="flex min-h-[60px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-6 lg:flex-nowrap lg:px-10">
              <div className="flex min-w-0 flex-1 items-center gap-3 lg:flex-none">
                <button
                  type="button"
                  aria-label="فتح القائمة"
                  onClick={() => setMobileNavOpen(true)}
                  className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-primary)] lg:hidden"
                >
                  <Menu className="h-6 w-6" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate font-display text-xl font-extrabold leading-tight sm:text-2xl">
                    {currentTabMeta.label}
                  </h1>
                  <p className="hidden truncate text-sm font-semibold text-[var(--text-secondary)] md:block">
                    {currentTabMeta.subtitle}
                  </p>
                </div>
              </div>

              {user.role !== "parent" && (
                <div className="relative order-3 w-full min-w-0 sm:order-none sm:w-auto sm:flex-1 lg:max-w-[240px] lg:px-2 xl:max-w-md xl:px-4">
                  <Search className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (e.target.value.trim()) setActiveTab("students");
                    }}
                    placeholder="ابحث عن طالب…"
                    aria-label="بحث عن طالب"
                    className="h-12 w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] pl-3 pr-11 text-base outline-none transition focus:border-teal-600"
                  />
                </div>
              )}

              <div className="ms-auto flex flex-wrap items-center justify-end gap-2">
                <select
                  aria-label="الفصل الدراسي"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="hidden h-12 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-sm font-bold 2xl:block"
                >
                  <option>الفصل الدراسي الأول</option>
                  <option>الفصل الدراسي الثاني</option>
                  <option>الفصل الدراسي الثالث</option>
                </select>
                <div
                  role="group"
                  aria-label="أفق التنبؤ"
                  className="hidden rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-1 text-sm font-extrabold xl:inline-flex"
                >
                  <button
                    type="button"
                    aria-pressed={activeHorizon === "early"}
                    onClick={() => setActiveHorizon("early")}
                    className={`min-h-[40px] rounded-[10px] px-3.5 transition ${
                      activeHorizon === "early"
                        ? "bg-navy-900 text-white shadow"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    مبكر
                  </button>
                  <button
                    type="button"
                    aria-pressed={activeHorizon === "late"}
                    onClick={() => setActiveHorizon("late")}
                    className={`min-h-[40px] rounded-[10px] px-3.5 transition ${
                      activeHorizon === "late"
                        ? "bg-navy-900 text-white shadow"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    متأخر
                  </button>
                </div>
                {user.role !== "parent" && (
                  <button
                    type="button"
                    onClick={startTour}
                    aria-label="بدء جولة عرض تقديمي"
                    title="جولة عرض تقديمي على بيانات الدفعة الحالية"
                    className="hidden h-12 items-center gap-2 rounded-btn bg-gradient-to-l from-navy-900 to-teal-600 px-4 text-sm font-extrabold text-white hover:brightness-110 xl:inline-flex"
                  >
                    <Play className="h-5 w-5 -scale-x-100" aria-hidden />
                    <span className="hidden 2xl:inline">جولة عرض</span>
                  </button>
                )}
                <NotificationsCenter
                  cohortStudents={visibleCohort}
                  onOpenProfile={openProfile}
                  viewer={{
                    role: user.role,
                    studentId: user.student_id,
                    className: user.class_name,
                    userKey: `${user.role}:${user.email}`,
                  }}
                  onOpenAll={() => selectTab("notifications")}
                />
                {canInstall && (
                  <button
                    type="button"
                    onClick={() => void promptInstall()}
                    aria-label="تثبيت التطبيق"
                    title="تثبيت التطبيق على هذا الجهاز"
                    className="hidden h-12 w-12 items-center justify-center rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:text-teal-700 xl:inline-flex"
                  >
                    <Download className="h-5 w-5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isDark ? "الوضع النهاري" : "الوضع الليلي"}
                  title={isDark ? "الوضع النهاري" : "الوضع الليلي"}
                  className="inline-flex h-12 w-12 items-center justify-center rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] transition hover:text-teal-700"
                >
                  {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => selectTab("myprofile")}
                  aria-label={`ملفي الشخصي: ${roleLabelAr(user.role)}`}
                  title={`ملفي الشخصي — ${user.name?.trim() || user.email} — ${roleLabelAr(user.role)}${isDemo ? " (تجريبي)" : ""}`}
                  className="inline-flex h-12 items-center gap-2 rounded-btn bg-gradient-to-br from-navy-900 to-teal-600 px-3.5 text-sm font-extrabold text-white transition hover:brightness-110"
                >
                  {(user.name?.trim() || roleLabelAr(user.role)).slice(0, 2)}
                  <span className="hidden max-w-28 truncate 2xl:inline">
                    {user.name?.trim() || roleLabelAr(user.role)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="تسجيل الخروج"
                  title="تسجيل الخروج"
                  className="inline-flex h-12 w-12 items-center justify-center rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-rose-300 hover:text-rose-700"
                >
                  <LogOut className="h-5 w-5 -scale-x-100" />
                </button>
              </div>

              {/* Mobile horizon switch (full-width second row) */}
              <div
                role="group"
                aria-label="أفق التنبؤ"
                className="order-4 grid w-full grid-cols-2 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-1 text-sm font-extrabold xl:hidden"
              >
                <button
                  type="button"
                  aria-pressed={activeHorizon === "early"}
                  onClick={() => setActiveHorizon("early")}
                  className={`min-h-[44px] rounded-[10px] px-3 transition ${
                    activeHorizon === "early" ? "bg-navy-900 text-white shadow" : "text-[var(--text-secondary)]"
                  }`}
                >
                  التنبؤ المبكر
                </button>
                <button
                  type="button"
                  aria-pressed={activeHorizon === "late"}
                  onClick={() => setActiveHorizon("late")}
                  className={`min-h-[44px] rounded-[10px] px-3 transition ${
                    activeHorizon === "late" ? "bg-navy-900 text-white shadow" : "text-[var(--text-secondary)]"
                  }`}
                >
                  التنبؤ المتأخر
                </button>
              </div>
            </div>
          </header>

          {/* Main Workspace */}
          <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-shell flex-1 px-4 pb-28 pt-7 sm:px-6 sm:py-9 md:pb-9 lg:px-10">
            <Suspense
              fallback={
                <div className="editorial-card flex items-center justify-center p-12 text-base font-bold text-[var(--text-secondary)]">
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
                  onNavigateTab={(tab) => selectTab(tab)}
                />
              )}

              {activeTab === "myprofile" && (
                <MyProfilePage
                  user={user}
                  cohortStudents={visibleCohort}
                  canWrite={canWrite}
                  onNavigateTab={(tab) => selectTab(tab)}
                  onOpenProfile={openProfile}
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

              {activeTab === "kanban" && (
                <KanbanPage canWrite={canWrite} cohortStudents={visibleCohort} onOpenProfile={openProfile} />
              )}

              {activeTab === "calendar" && <CalendarPage onNavigateTab={(tab) => selectTab(tab)} />}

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
                    <p className="text-xl font-extrabold">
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
                  onNavigateTab={(tab) => selectTab(tab)}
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

              {activeTab === "users" && user.role === "admin" && <AdminUsersPage />}

              {activeTab === "automation" &&
                (user.role === "admin" || user.role === "counselor") && (
                  <AutomationPage />
                )}

              {activeTab === "notifications" && (
                <NotificationsPage
                  cohortStudents={visibleCohort}
                  viewer={{
                    role: user.role,
                    studentId: user.student_id,
                    className: user.class_name,
                    userKey: `${user.role}:${user.email}`,
                  }}
                  onOpenProfile={openProfile}
                  onNavigateTab={(tab) => selectTab(tab)}
                />
              )}

              {activeTab === "structure" && user.role !== "parent" && (
                <StructurePage cohortStudents={visibleCohort} onOpenProfile={openProfile} />
              )}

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


      {/* Mobile bottom navigation (<768px, Stitch merge) */}
      {(
        <nav
          aria-label="التنقل السفلي"
          className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-hairline)] bg-[var(--surface-card)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          <div className={`mx-auto grid max-w-md ${user.role === "parent" ? "grid-cols-2" : "grid-cols-4"}`}>
            {(user.role === "parent"
              ? [
                  { id: "profile" as ActiveTab, label: "ملف ابني", icon: Users },
                  { id: "myprofile" as ActiveTab, label: "ملفي", icon: UserCircle },
                ]
              : ALL_TABS.filter((t) => ["dashboard", "students", "plan", "reports"].includes(t.id) && t.roles.includes(user.role))
            ).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[13px] font-extrabold transition ${
                    isActive ? "text-teal-700 dark:text-teal-200" : "text-[var(--text-secondary)]"
                  }`}
                >
                  <span className={`grid h-9 w-14 place-items-center rounded-full transition ${isActive ? "bg-[var(--tint-teal-bg)]" : ""}`}>
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  {item.id === "dashboard" ? "نظرة عامة" : item.id === "plan" ? "الخطط" : item.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {tourOpen && user.role !== "parent" && (
        <PresentationTour
          cohortStudents={visibleCohort}
          onNavigateTab={(tab) => selectTab(tab)}
          onOpenProfile={openProfile}
          onPreparePlan={(student) => void handleInspectSampleStudent(student, false)}
          onClose={endTour}
          userRole={user.role}
        />
      )}
    </div>
  );
}
