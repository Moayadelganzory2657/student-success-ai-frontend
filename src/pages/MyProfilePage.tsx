import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BellRing,
  CalendarDays,
  ClipboardList,
  FileText,
  KanbanSquare,
  Mail,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCog,
  Users,
  Workflow,
} from "lucide-react";
import { apiClient } from "../api/client";
import { Bar3DChart, TiltScene } from "../components/Charts3D";
import { classLabelAr, isRiskLevel, roleLabelAr } from "../lib/arabic";
import { localDateKey } from "../lib/tasks";
import type {
  AuthUser,
  BackendTask,
  CohortStudentItem,
  DashboardSummary,
} from "../types/api";

export type MyProfileNavTab =
  | "dashboard" | "students" | "kanban" | "calendar" | "ai" | "reports"
  | "plan" | "settings" | "users" | "automation" | "profile" | "myprofile";

interface MyProfilePageProps {
  user: AuthUser;
  cohortStudents: CohortStudentItem[];
  canWrite: boolean;
  onNavigateTab: (tab: MyProfileNavTab) => void;
  onOpenProfile: (student: CohortStudentItem) => void;
}

const SCOPE_AR: Record<AuthUser["role"], string> = {
  admin: "كل الطلاب والفصول وإدارة المستخدمين",
  counselor: "كل الطلاب — متابعة وقراءة، والقرار للمرشد",
  teacher: "طلاب فصلك فقط",
  parent: "ملف ابنك فقط",
};

export function MyProfilePage({
  user,
  cohortStudents,
  canWrite,
  onNavigateTab,
  onOpenProfile,
}: MyProfilePageProps) {
  const [tasks, setTasks] = useState<BackendTask[]>([]);
  const [tasksNote, setTasksNote] = useState<string | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .listTasks(user.role === "parent" && user.student_id ? { student_id: user.student_id } : undefined)
      .then((rows) => {
        if (cancelled) return;
        const mine = rows.filter((t) => {
          if (user.role === "parent") return t.student_id === user.student_id;
          if (user.role === "admin") return true;
          const who = `${t.assignee ?? ""} ${t.assignee_role ?? ""}`.toLowerCase();
          return (
            (user.email && who.includes(user.email.toLowerCase())) ||
            (user.name && who.includes(user.name.toLowerCase())) ||
            who.includes(user.role)
          );
        });
        setTasks(mine);
      })
      .catch(() => {
        if (!cancelled) setTasksNote(user.role === "parent" ? "مهام متابعة ابنك غير متاحة من الخادم بعد." : "مهامك من الخادم غير متاحة بعد — افتح لوحة كانبان لمهام هذا الجهاز.");
      });
    if (user.role !== "parent") {
      apiClient.getDashboardSummary().then((s) => { if (!cancelled) setSummary(s); }).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [user]);

  const today = localDateKey();
  const openTasks = tasks.filter((t) => t.status !== "done");
  const overdue = openTasks.filter((t) => t.due_date && t.due_date < today);
  const high = cohortStudents.filter((s) => isRiskLevel(s.risk_level, "High"));
  const medium = cohortStudents.filter((s) => isRiskLevel(s.risk_level, "Medium"));
  const low = cohortStudents.filter((s) => isRiskLevel(s.risk_level, "Low"));
  const topStudents = useMemo(
    () => [...cohortStudents].sort((a, b) => b.risk_probability - a.risk_probability).slice(0, 5),
    [cohortStudents]
  );
  const upcoming = useMemo(
    () => [...openTasks].sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")).slice(0, 5),
    [openTasks]
  );

  const displayName = user.name?.trim() || roleLabelAr(user.role);
  const initials = displayName.replace(/\s+/g, " ").slice(0, 2);
  const isParent = user.role === "parent";

  const shortcuts: { tab: MyProfileNavTab; icon: typeof Users; title: string; note: string }[] =
    isParent
      ? [
          { tab: "profile", icon: Users, title: "ملف ابني", note: "تقدمه ودرجاته وخطة تحسينه" },
          { tab: "myprofile", icon: ShieldCheck, title: "حسابي ونطاق وصولي", note: "أنت هنا — بياناتك وصلاحياتك" },
        ]
      : [
          { tab: "students", icon: Users, title: user.role === "teacher" ? "طلاب فصلي" : "طلابي", note: `${cohortStudents.length} طالبًا في نطاقك، ${high.length} بخطورة مرتفعة` },
          { tab: "kanban", icon: KanbanSquare, title: "مهامي", note: tasksNote ? "مهام هذا الجهاز من لوحة كانبان" : `${openTasks.length} مهمة مفتوحة، ${overdue.length} متأخرة` },
          { tab: "reports", icon: FileText, title: "تقاريري", note: summary?.reports_total != null ? `${summary.reports_total} تقريرًا جاهزًا` : "توليد ومشاركة التقارير" },
          { tab: "calendar", icon: CalendarDays, title: "تقويمي", note: "مواعيد المتابعات واستحقاقات المهام" },
          { tab: "ai", icon: BellRing, title: "تنبيهاتي المبكرة", note: "من تراجع ولماذا — ثم مهمة متابعة" },
          { tab: "plan", icon: ClipboardList, title: "خطط التحسين", note: "تدخل موجّه على مدى 3 أسابيع" },
        ];

  const settingsLinks: { tab: MyProfileNavTab; icon: typeof Settings; title: string; note: string }[] =
    isParent
      ? []
      : [
          { tab: "settings", icon: Settings, title: "إعدادات النظام", note: "حالة النظام والتشغيل الشهري" },
          ...(user.role === "admin"
            ? [{ tab: "users" as const, icon: UserCog, title: "إدارة المستخدمين والصلاحيات", note: "الأدوار ونطاق الوصول" }]
            : []),
          ...(user.role === "admin" || user.role === "counselor"
            ? [{ tab: "automation" as const, icon: Workflow, title: "الأتمتة والاعتمادات", note: "خطوط التشغيل وطلبات الاعتماد" }]
            : []),
        ];

  return (
    <div className="space-y-6">
      {/* Animated 3D profile header */}
      <section aria-label="ملفي الشخصي" className="relative overflow-hidden rounded-[28px] bg-gradient-to-l from-navy-950 via-navy-900 to-teal-700 p-6 text-white shadow-lift sm:p-8">
        <div aria-hidden className="anim-aurora pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-teal-500/25 blur-[80px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-gold-400/15 blur-[80px]" />
        <div className="relative flex flex-wrap items-center gap-6">
          <TiltScene maxTilt={14}>
            <div className="sanad-avatar-float relative h-28 w-28">
              <span aria-hidden className="sanad-avatar-orbit absolute inset-0 rounded-full border-2 border-dashed border-teal-200/50" />
              <span aria-hidden className="absolute -inset-2 rounded-full border border-white/15" />
              <span className="absolute inset-2 grid place-items-center rounded-full bg-gradient-to-br from-teal-400 via-teal-600 to-navy-900 font-display text-[26px] font-extrabold leading-none shadow-[0_24px_44px_-14px_rgba(0,0,0,0.65),inset_0_2px_0_rgba(255,255,255,0.45)] ring-2 ring-white/40">
                {initials}
              </span>
              <span aria-hidden className="absolute -bottom-1 -left-1 grid h-8 w-8 place-items-center rounded-full bg-gold-400 text-navy-950 shadow-lg ring-2 ring-navy-900">
                <ShieldCheck className="h-5 w-5" />
              </span>
            </div>
          </TiltScene>
          <div className="min-w-[240px] flex-1">
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-teal-200/30 bg-white/12 px-4 py-1.5 text-sm font-bold text-teal-100">
              <Sparkles className="h-4 w-4" aria-hidden />
              ملفي الشخصي
              {user.demo ? " — وضع تجريبي" : ""}
            </span>
            <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.3]">{displayName}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-semibold text-white/85">
              <span>{roleLabelAr(user.role)}</span>
              {user.class_name && <span>· فصل {classLabelAr(user.class_name)}</span>}
              {user.student_id && (
                <span>· الطالب المرتبط: <span className="ltr-num font-bold">{user.student_id}</span></span>
              )}
              {user.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-4 w-4" aria-hidden />
                  <span dir="ltr" className="ltr-num">{user.email}</span>
                </span>
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-white/12 px-4 py-1.5 text-sm font-extrabold">
                نطاق الوصول: {SCOPE_AR[user.role]}
              </span>
              <span className="rounded-full bg-white/12 px-4 py-1.5 text-sm font-extrabold">
                {canWrite ? "صلاحية: قراءة وكتابة" : "صلاحية: قراءة ومتابعة"}
              </span>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-center">
            {([
              [isParent ? "ابني" : "طلابي", cohortStudents.length],
              ["خطورة مرتفعة", high.length],
              ["مهام مفتوحة", openTasks.length],
            ] as [string, number][]).map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15">
                <dd className="font-display text-3xl font-extrabold tabular-nums">{value}</dd>
                <dt className="mt-0.5 text-[13px] font-bold text-white/75">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Shortcuts */}
      <section aria-label="اختصاراتي" className="space-y-4">
        <h3 className="font-display text-2xl font-extrabold">اختصاراتي</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shortcuts.map((s) => (
            <button key={s.tab} type="button" onClick={() => onNavigateTab(s.tab)}
              className="editorial-card group flex min-h-[96px] items-start gap-3 p-5 text-start">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--tint-teal-bg)] text-[var(--tint-teal-text)]">
                <s.icon className="h-6 w-6" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-extrabold">{s.title}</span>
                <span className="mt-1 block text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">{s.note}</span>
              </span>
              <ArrowLeft className="mt-1 h-5 w-5 shrink-0 text-[var(--text-muted)] transition group-hover:-translate-x-1" aria-hidden />
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* My cohort risk (3D) */}
        <section aria-label="توزيع خطورة طلابي" className="editorial-card p-5">
          <h3 className="font-display text-xl font-extrabold">
            {isParent ? "حالة ابني" : "توزيع خطورة طلابي"} — رسم ثلاثي الأبعاد
          </h3>
          {cohortStudents.length > 0 ? (
            <Bar3DChart
              ariaLabel="توزيع خطورة الطلاب في نطاقي"
              height={210}
              items={[
                { label: "خطورة مرتفعة", value: high.length, color: "#e11d48" },
                { label: "خطورة متوسطة", value: medium.length, color: "#f3b544" },
                { label: "مسار مستقر", value: low.length, color: "#18a6a0" },
              ]}
            />
          ) : (
            <p className="py-10 text-center font-semibold text-[var(--text-secondary)]">
              {isParent
                ? "ملف ابنك لم يُحمّل بعد — إن استمر ذلك تواصل مع إدارة المدرسة لربط بريدك بملفه."
                : "لا طلاب في نطاقك بعد — ستظهر بياناتهم هنا فور مزامنتها."}
            </p>
          )}
          {topStudents.length > 0 && (
            <ul className="mt-2 divide-y divide-[var(--border-hairline)]">
              {topStudents.map((s) => (
                <li key={`${s.student_id}-${s.subject}`}>
                  <button type="button" onClick={() => onOpenProfile(s)}
                    className="flex min-h-[52px] w-full items-center justify-between gap-3 py-2 text-start">
                    <span className="font-extrabold">
                      {(s.raw_payload?.["الاسم"] as string | undefined) || s.student_id}
                      <span className="ltr-num ms-2 text-sm font-bold text-[var(--text-secondary)]">{s.student_id}</span>
                    </span>
                    <span className={`rounded-full px-3 py-1 text-sm font-extrabold ${isRiskLevel(s.risk_level, "High") ? "bg-[var(--tint-red-bg)] text-[var(--tint-red-text)]" : isRiskLevel(s.risk_level, "Medium") ? "bg-[var(--tint-gold-bg)] text-[var(--tint-gold-text)]" : "bg-[var(--tint-teal-bg)] text-[var(--tint-teal-text)]"}`}>
                      {Math.round(s.risk_probability * 100)}%
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* My upcoming tasks + account/settings */}
        <div className="space-y-6">
          <section aria-label="مهامي القريبة" className="editorial-card p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-xl font-extrabold">مهامي القريبة</h3>
              {!isParent && (
                <button type="button" onClick={() => onNavigateTab("kanban")}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-btn bg-[var(--tint-teal-bg)] px-4 text-sm font-extrabold text-[var(--tint-teal-text)]">
                  لوحة كانبان <ArrowLeft className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
            {tasksNote && <p className="mt-3 text-sm font-bold text-[var(--tint-gold-text)]">{tasksNote}</p>}
            {upcoming.length > 0 ? (
              <ul className="mt-3 divide-y divide-[var(--border-hairline)]">
                {upcoming.map((t) => (
                  <li key={t.id} className="flex min-h-[52px] items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-extrabold">{t.title}</span>
                      <span className="block text-[13px] font-bold text-[var(--text-secondary)]">
                        {t.student_id ? <span className="ltr-num">{t.student_id}</span> : "عام"}
                        {t.kind ? ` · ${t.kind}` : ""}
                      </span>
                    </span>
                    {t.due_date && (
                      <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-extrabold ${t.due_date < today ? "bg-[var(--tint-red-bg)] text-[var(--tint-red-text)]" : "bg-[var(--surface-elevated)]"}`}>
                        <span className="ltr-num">{t.due_date}</span>
                        {t.due_date < today ? " متأخرة" : t.due_date === today ? " اليوم" : ""}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              !tasksNote && (
                <p className="py-8 text-center font-semibold text-[var(--text-secondary)]">
                  {isParent ? "لا مهام متابعة مرتبطة بملف ابنك حاليًا." : "لا مهام مفتوحة مسندة إليك — أحسنت."}
                </p>
              )
            )}
          </section>

          <section aria-label="بيانات الحساب والإعدادات" className="editorial-card p-5">
            <h3 className="font-display text-xl font-extrabold">بيانات الحساب والإعدادات</h3>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-base sm:grid-cols-2">
              {([
                ["الاسم", displayName],
                ["الدور", roleLabelAr(user.role)],
                ["البريد", user.email || "—"],
                ["النطاق", SCOPE_AR[user.role]],
                ["الفصل", user.class_name ? classLabelAr(user.class_name) : "—"],
                ["الطالب المرتبط", user.student_id || "—"],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-[var(--surface-elevated)] px-4 py-3">
                  <dt className="text-[13px] font-extrabold text-[var(--text-secondary)]">{k}</dt>
                  <dd className="mt-0.5 break-words font-extrabold" dir={k === "البريد" ? "ltr" : undefined}>{v}</dd>
                </div>
              ))}
            </dl>
            {settingsLinks.length > 0 && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {settingsLinks.map((s) => (
                  <button key={s.tab} type="button" onClick={() => onNavigateTab(s.tab)}
                    className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-[var(--border-hairline)] px-4 py-3 text-start transition hover:border-teal-500">
                    <s.icon className="h-6 w-6 shrink-0 text-teal-700 dark:text-teal-200" aria-hidden />
                    <span className="min-w-0">
                      <span className="block font-extrabold">{s.title}</span>
                      <span className="block text-[13px] font-bold text-[var(--text-secondary)]">{s.note}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
            <p className="mt-4 text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
              بيانات مرجعية لإثبات المفهوم فقط — القرار بيد المرشد، وفق نظام حماية البيانات الشخصية.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
