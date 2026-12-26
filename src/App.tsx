import { useEffect, useState } from "react";
import {
  Activity,
  BookMarked,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Moon,
  ShieldAlert,
  Sheet,
  Sun,
  UserPlus,
} from "lucide-react";
import { API_BASE_URL, apiClient } from "./api/client";
import { AlignmentSourcesPage } from "./pages/AlignmentSourcesPage";
import { DashboardPage } from "./pages/DashboardPage";
import { GoogleSheetsPage } from "./pages/GoogleSheetsPage";
import { ImprovementPlanPage } from "./pages/ImprovementPlanPage";
import { ReportsPage } from "./pages/ReportsPage";
import { StudentEntryPage } from "./pages/StudentEntryPage";
import type {
  BatchPredictionResponse,
  CohortStudentItem,
  HealthResponse,
  HorizonType,
  SinglePredictionResponse,
  StudentImprovementPlan,
} from "./types/api";

type ActiveTab = "dashboard" | "entry" | "plan" | "reports" | "sheets" | "alignment";

const TABS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "لوحة المعلومات", shortLabel: "الرئيسية", icon: LayoutDashboard },
  { id: "entry", label: "إدخال / رفع البيانات", shortLabel: "البيانات", icon: UserPlus },
  { id: "plan", label: "خطة التحسين المباشرة", shortLabel: "الخطة", icon: ClipboardList },
  { id: "reports", label: "تقارير الذكاء الاصطناعي", shortLabel: "التقارير", icon: FileText },
  { id: "sheets", label: "مزامنة Google Sheets", shortLabel: "Sheets", icon: Sheet },
  { id: "alignment", label: "المقرر والمصادر العلمية", shortLabel: "المصادر", icon: BookMarked },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [activeHorizon, setActiveHorizon] = useState<HorizonType>("early");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthOffline, setHealthOffline] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return document.documentElement.classList.contains("dark");
    } catch {
      return false;
    }
  });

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

  // Lifted shared workflow state across all 6 views
  const [activePrediction, setActivePrediction] = useState<SinglePredictionResponse | null>(null);
  const [activeRawPayload, setActiveRawPayload] = useState<Record<string, unknown> | null>(null);
  const [activeImprovementPlan, setActiveImprovementPlan] =
    useState<StudentImprovementPlan | null>(null);
  const [cohortStudents, setCohortStudents] = useState<CohortStudentItem[]>([]);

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

  const mergeIntoCohort = (incoming: CohortStudentItem[]) => {
    setCohortStudents((prev) => {
      const map = new Map<string, CohortStudentItem>();
      for (const item of prev) {
        map.set(`${item.student_id}-${item.subject}`, item);
      }
      for (const item of incoming) {
        map.set(`${item.student_id}-${item.subject}`, item);
      }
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
    if (res.priority_plans.length > 0) {
      setActiveImprovementPlan(res.priority_plans[0]);
    }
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <a href="#main-content" className="skip-link">
        تخطي إلى المحتوى الرئيسي
      </a>
      {/* Executive Top Header */}
      <header className="no-print border-b border-navy-900/10 bg-navy-800 text-white shadow">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-teal-600 px-2.5 py-0.5 text-xs font-extrabold">
                مجموعة مدارس الرياض
              </span>
              <span className="text-xs text-teal-200">
                MBA AI Strategy — إشراف د. شريف محمد توفيق
              </span>
            </div>
            <h1 className="mt-1 text-lg font-extrabold md:text-xl">
              نظام الذكاء الاصطناعي للتنبؤ بالتعثر الدراسي والتدخل المبكر
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}
              title={isDark ? "الوضع النهاري" : "الوضع الليلي"}
              className="inline-flex items-center justify-center rounded-xl bg-navy-900 p-2 text-slate-200 transition hover:bg-navy-700 hover:text-white"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-teal-300" />}
            </button>

            {/* Early / Late Horizon Toggle */}
            <div className="flex rounded-xl bg-navy-900 p-1 text-xs font-bold" role="group" aria-label="أفق التنبؤ">
              <button
                type="button"
                aria-pressed={activeHorizon === "early"}
                onClick={() => setActiveHorizon("early")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  activeHorizon === "early"
                    ? "bg-teal-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                التنبؤ المبكر (G1)
              </button>
              <button
                type="button"
                aria-pressed={activeHorizon === "late"}
                onClick={() => setActiveHorizon("late")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  activeHorizon === "late"
                    ? "bg-teal-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                التنبؤ المتأخر (G1+G2)
              </button>
            </div>

            {/* Backend Health Pill */}
            <div
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
                health
                  ? "bg-emerald-500/20 text-emerald-200"
                  : healthOffline
                  ? "bg-rose-500/20 text-rose-200"
                  : "bg-white/10 text-slate-200"
              }`}
              title={`API: ${API_BASE_URL}`}
            >
              <Activity className="h-3.5 w-3.5" />
              {health
                ? `متصل بالخادم v${health.version}`
                : healthOffline
                ? "الخادم غير متصل"
                : "جارٍ الفحص..."}
            </div>
          </div>
        </div>

        {/* Navigation Tabs — Responsive compact labels prevent clipping at 862x722 */}
        <nav aria-label="التنقل الرئيسي" className="border-t border-white/10 bg-navy-900/60">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-3 py-2 md:flex-nowrap md:justify-between lg:justify-start">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition lg:gap-2 lg:px-4 ${
                    isActive
                      ? "bg-teal-600 text-white shadow"
                      : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="hidden xl:inline">{tab.label}</span>
                  <span className="xl:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* PDPL & PoC Governance Strip */}
      <div className="no-print border-b border-amber-200 bg-amber-50/90 dark:border-amber-900/50 dark:bg-amber-950/40">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>
            <strong>تنبيه الحوكمة وPDPL:</strong> بيانات الأساس المرجعية مأخوذة من مجموعة UCI العالمية (n=1,044) لإثبات المفهوم فقط وليست بيانات طلبة مدارس الرياض، وجميع التنبؤات مؤشرات مساندة خاضعة للمراجعة البشرية للمرشد والأخصائي.
          </span>
        </div>
      </div>

      {/* Main Content */}
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-6">
        {activeTab === "dashboard" && (
          <DashboardPage
            activeHorizon={activeHorizon}
            cohortStudents={cohortStudents}
            onInspectStudent={handleInspectSampleStudent}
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

        {activeTab === "alignment" && <AlignmentSourcesPage />}
      </main>
    </div>
  );
}
