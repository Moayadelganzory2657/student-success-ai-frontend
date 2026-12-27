import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CalendarClock,
  ClipboardList,
  FileText,
  Presentation,
  UserPlus,
  Users,
} from "lucide-react";
import {
  ExecutiveTiles,
  StatusPill,
  StudentTable,
  planStatus,
  studentClass,
  studentName,
} from "../components/widgets";
import { RiskBadge } from "../components/RiskBadge";
import type { CohortStudentItem } from "../types/api";
import { classLabelAr, isRiskLevel } from "../lib/arabic";

interface TeacherPageProps {
  /** Cohort already role-filtered in App (teacher = own class only). */
  cohortStudents: CohortStudentItem[];
  className?: string | null;
  isAdminView: boolean;
  onOpenProfile: (student: CohortStudentItem) => void;
  onOpenPlan: (student: CohortStudentItem) => void;
  onNavigateTab: (tab: "entry" | "reports" | "ai" | "students") => void;
}

/** Teacher dashboard: my-class high-risk list, plans due, quick actions.
 *  Admins get a class selector over the full cohort. */
export function TeacherPage({
  cohortStudents,
  className,
  isAdminView,
  onOpenProfile,
  onOpenPlan,
  onNavigateTab,
}: TeacherPageProps) {
  const cohort = useMemo(
    () => cohortStudents.filter((s) => s.source_origin !== "sample"),
    [cohortStudents]
  );
  const classes = useMemo(
    () => Array.from(new Set(cohort.map((s) => studentClass(s)))).sort(),
    [cohort]
  );
  const [selectedClass, setSelectedClass] = useState<string>("");

  const effectiveClass = isAdminView
    ? selectedClass || classes[0] || ""
    : className?.trim() || classes[0] || "";
  const mine = useMemo(
    () =>
      (effectiveClass
        ? cohort.filter((s) => studentClass(s) === effectiveClass)
        : cohort
      )
        .slice()
        .sort((a, b) => b.risk_probability - a.risk_probability),
    [cohort, effectiveClass]
  );

  const highRisk = mine.filter((s) => isRiskLevel(s.risk_level, "High"));
  const plansDue = mine.filter(
    (s) => isRiskLevel(s.risk_level, "High") || isRiskLevel(s.risk_level, "Medium")
  );
  const avgRisk = mine.length
    ? mine.reduce((sum, s) => sum + s.risk_percent, 0) / mine.length
    : 0;

  const quickActions = [
    { label: "إدخال بيانات طالب", icon: UserPlus, tab: "entry" as const },
    { label: "تقارير الفصل", icon: FileText, tab: "reports" as const },
    { label: "نتائج الذكاء الاصطناعي", icon: Bot, tab: "ai" as const },
    { label: "كل الطلاب", icon: Users, tab: "students" as const },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-card bg-gradient-to-l from-navy-900 via-navy-800 to-teal-600 p-6 text-white shadow-lift">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-emerald-100">
              <Presentation className="h-3.5 w-3.5" />
              {isAdminView ? "عرض الإدارة — اختر فصلًا" : "لوحة المعلم"}
            </span>
            <h2 className="mt-2 text-2xl font-extrabold">
              فصلي{effectiveClass ? `: ${classLabelAr(effectiveClass)}` : ""}
            </h2>
            <p className="mt-1 text-sm text-slate-200">
              الطلاب الأعلى خطورة أولًا، وخطط التحسين المستحقة، وإجراءات سريعة.
            </p>
            {!isAdminView && !className?.trim() && (
              <p className="mt-2 rounded-btn bg-amber-400/20 px-3 py-2 text-xs font-bold text-amber-100 ring-1 ring-amber-300/40">
                لم يُربط حسابك بفصل بعد من الإدارة — تُعرض بيانات الفصل المتاح حاليًا،
                وتواصل مع الإدارة لربط فصلك.
              </p>
            )}
          </div>
          {isAdminView && classes.length > 1 && (
            <label className="flex items-center gap-2 text-sm font-bold">
              الفصل
              <select
                value={effectiveClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                aria-label="اختيار الفصل"
                className="rounded-btn border border-white/25 bg-white px-3 py-2 text-sm font-extrabold text-navy-900"
              >
                {classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {classLabelAr(cls)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      <ExecutiveTiles
        tiles={[
          { value: String(mine.length), label: "طلاب الفصل", tone: "blue" },
          { value: String(highRisk.length), label: "خطورة عالية — تدخل عاجل", tone: "cream" },
          { value: String(plansDue.length), label: "خطط مستحقة / تحتاج مراجعة", tone: "lavender" },
          { value: `${avgRisk.toFixed(1)}%`, label: "متوسط خطورة الفصل", tone: "mint" },
        ]}
      />

      <section className="editorial-card p-5">
        <h3 className="mb-3 text-base font-extrabold text-navy-900">إجراءات سريعة</h3>
        <div className="flex flex-wrap gap-2">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.tab}
                type="button"
                onClick={() => onNavigateTab(action.tab)}
                className="inline-flex items-center gap-2 rounded-btn border border-[#e5eaf1] bg-white px-4 py-2.5 text-sm font-extrabold text-navy-900 hover:border-teal-600 hover:text-teal-700"
              >
                <Icon className="h-4 w-4 text-teal-600" /> {action.label}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
          <AlertTriangle className="h-5 w-5 text-rose-600" />
          طلاب فصلي بخطورة عالية ({highRisk.length})
        </h3>
        <p className="mb-4 text-xs text-[#64748b]">
          راجع خطة كل طالب خلال 48 ساعة وسجّل التدخل من ملفه.
        </p>
        {highRisk.length ? (
          <StudentTable students={highRisk} onOpenProfile={onOpenProfile} onOpenPlan={onOpenPlan} />
        ) : (
          <p className="rounded-card border border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-800">
            لا طلاب بخطورة عالية في هذا الفصل حاليًا — واصل المتابعة الدورية.
          </p>
        )}
      </section>

      <section className="editorial-card p-5">
        <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
          <CalendarClock className="h-5 w-5 text-ai-500" /> خطط التحسين المستحقة ({plansDue.length})
        </h3>
        <p className="mb-4 text-xs text-[#64748b]">
          خطط قيد التنفيذ أو تحتاج مراجعة هذا الأسبوع (خطورة عالية ومتوسطة).
        </p>
        {plansDue.length === 0 ? (
          <p className="text-sm text-[#64748b]">لا خطط مستحقة حاليًا.</p>
        ) : (
          <ul className="space-y-2">
            {plansDue.map((st) => {
              const plan = planStatus(st);
              return (
                <li
                  key={`${st.student_id}-${st.subject}`}
                  className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#f5f7fb] px-4 py-3 ring-1 ring-[#e5eaf1]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-[#172033]">
                      {studentName(st)}
                    </span>
                    <span className="block truncate text-xs text-[#64748b]">
                      {st.suggested_next_step || "مراجعة خطة التحسين مع المرشد"}
                    </span>
                  </span>
                  <RiskBadge level={st.risk_level} percent={st.risk_percent} />
                  <StatusPill tone={plan.tone}>{plan.label}</StatusPill>
                  <span className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(st)}
                      className="rounded-btn bg-navy-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-600"
                    >
                      الملف
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPlan(st)}
                      className="rounded-btn border border-[#e5eaf1] bg-white px-3 py-1.5 text-xs font-bold text-navy-900 hover:border-teal-600 hover:text-teal-700"
                    >
                      <ClipboardList className="ml-1 inline h-3.5 w-3.5" /> الخطة
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
