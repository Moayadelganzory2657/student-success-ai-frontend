import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BellRing,
  BookOpen,
  Bot,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  Gauge,
  Home,
  KanbanSquare,
  KeyRound,
  LayoutDashboard,
  Network,
  Presentation,
  UserCog,
  UserPlus,
  UserRoundSearch,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { isRiskLevel, riskLabelAr } from "../lib/arabic";
import { studentName } from "./widgets";
import type { CohortStudentItem, UserRole } from "../types/api";

/**
 * «جولة عرض» — جولة تقديمية منطقية خطوة بخطوة تغطي كل أقسام سند:
 * الصفحة الرئيسية ← تسجيل الدخول ← نظرة عامة ← الطلاب ← ملف الطالب ←
 * الإدخال ← التنبيهات المبكرة (ذكاء اصطناعي) ← الإشعارات ← كانبان ←
 * التقويم ← خطط التحسين ← التقارير ← دقة النظام ← الأتمتة ← إدارة
 * المستخدمين ← هيكل المدرسة ← مكونات النظام ← كيف يعمل النظام.
 * كل خطوة تنتقل فعليًا لقسمها (عدا الرئيسية/الدخول: تُشرح دون تسجيل
 * خروج)، مع نص تعليق قصير للمقدّم بأرقام حقيقية من الدفعة المحمّلة،
 * تنقّل سابق/تالي، قفز لأي خطوة، وشريط تقدم. Esc للإنهاء.
 */

export type TourTab =
  | "dashboard"
  | "students"
  | "entry"
  | "ai"
  | "notifications"
  | "kanban"
  | "calendar"
  | "plan"
  | "reports"
  | "evaluation"
  | "automation"
  | "users"
  | "structure"
  | "architecture"
  | "methodology";

interface TourStep {
  id: string;
  titleAr: string;
  icon: typeof Gauge;
  /** Tab to open for this step; omitted = narrate in place. */
  tab?: TourTab;
  /** Open the highest-risk student's profile instead of a tab. */
  openProfile?: boolean;
  /** Roles that may actually open the section; others hear the narration. */
  roles?: UserRole[];
  /** CSS selector of the region to highlight, when present on the page. */
  anchor?: string;
}

const STAFF: UserRole[] = ["admin", "teacher", "counselor"];

const STEPS: TourStep[] = [
  { id: "landing", titleAr: "الصفحة الرئيسية", icon: Home },
  { id: "login", titleAr: "تسجيل الدخول والصلاحيات", icon: KeyRound },
  { id: "dashboard", titleAr: "نظرة عامة — مؤشرات الدفعة", icon: LayoutDashboard, tab: "dashboard", roles: STAFF, anchor: '[data-tour="kpis"]' },
  { id: "students", titleAr: "الطلاب — الجدول والبحث والتصفية", icon: Users, tab: "students", roles: STAFF },
  { id: "profile", titleAr: "ملف الطالب — الصورة الكاملة", icon: UserRoundSearch, openProfile: true, roles: STAFF, anchor: '[data-tour="profile"]' },
  { id: "entry", titleAr: "إدخال البيانات والتنبؤ الفوري", icon: UserPlus, tab: "entry", roles: ["admin", "teacher"] },
  { id: "ai", titleAr: "التنبيهات المبكرة — من تراجع ولماذا؟", icon: Bot, tab: "ai", roles: STAFF },
  { id: "notifications", titleAr: "الإشعارات — ما يحتاج انتباهك", icon: BellRing, tab: "notifications", roles: STAFF },
  { id: "kanban", titleAr: "لوحة كانبان — التدخلات والمتابعات", icon: KanbanSquare, tab: "kanban", roles: STAFF },
  { id: "calendar", titleAr: "التقويم — مواعيد المتابعات", icon: CalendarDays, tab: "calendar", roles: STAFF },
  { id: "plan", titleAr: "خطط التحسين — تدخل 3 أسابيع", icon: ClipboardList, tab: "plan", roles: STAFF, anchor: '[data-tour="plan"]' },
  { id: "reports", titleAr: "التقارير والتحقق برمز QR", icon: FileCheck2, tab: "reports", roles: STAFF, anchor: '[data-tour="reports"]' },
  { id: "evaluation", titleAr: "دقة النظام وتقييم النموذج", icon: Gauge, tab: "evaluation", roles: STAFF, anchor: '[data-tour="evaluation"]' },
  { id: "automation", titleAr: "الأتمتة — خطوط التشغيل والاعتمادات", icon: Workflow, tab: "automation", roles: ["admin", "counselor"] },
  { id: "users", titleAr: "إدارة المستخدمين والصلاحيات", icon: UserCog, tab: "users", roles: ["admin"] },
  { id: "structure", titleAr: "هيكل المدرسة — صفوف وفصول ومعلمون", icon: Building2, tab: "structure", roles: STAFF },
  { id: "architecture", titleAr: "مكونات النظام والبنية والأمان", icon: Network, tab: "architecture", roles: STAFF },
  { id: "methodology", titleAr: "كيف يعمل النظام؟ — المنهجية", icon: BookOpen, tab: "methodology", roles: STAFF },
];

function pickStudents(cohort: CohortStudentItem[]) {
  const sorted = [...cohort].sort((a, b) => b.risk_percent - a.risk_percent);
  const high =
    sorted.find((s) => isRiskLevel(s.risk_level, "High")) ?? sorted[0] ?? null;
  const rest = sorted.filter((s) => s !== high);
  const medium =
    rest.find((s) => isRiskLevel(s.risk_level, "Medium")) ??
    [...rest].sort((a, b) => Math.abs(a.risk_percent - 50) - Math.abs(b.risk_percent - 50))[0] ??
    null;
  const low =
    [...rest].reverse().find((s) => s !== medium && isRiskLevel(s.risk_level, "Low")) ??
    [...rest].reverse().find((s) => s !== medium) ??
    null;
  return { high, medium, low };
}

export function PresentationTour({
  cohortStudents,
  onNavigateTab,
  onOpenProfile,
  onPreparePlan,
  onClose,
  userRole = "admin",
}: {
  cohortStudents: CohortStudentItem[];
  onNavigateTab: (tab: TourTab) => void;
  onOpenProfile: (student: CohortStudentItem) => void;
  /** Prefetch the improvement plan without navigating (plan step shows it). */
  onPreparePlan: (student: CohortStudentItem) => void;
  onClose: () => void;
  /** Current role: restricted sections are narrated, not opened. */
  userRole?: UserRole;
}) {
  const [step, setStep] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const preparedFor = useRef<string | null>(null);

  const { high, medium, low } = useMemo(() => pickStudents(cohortStudents), [cohortStudents]);
  const counts = useMemo(
    () => ({
      total: cohortStudents.length,
      high: cohortStudents.filter((s) => isRiskLevel(s.risk_level, "High")).length,
      medium: cohortStudents.filter((s) => isRiskLevel(s.risk_level, "Medium")).length,
      low: cohortStudents.filter((s) => isRiskLevel(s.risk_level, "Low")).length,
      classes: new Set(
        cohortStudents.map((s) => String(s.raw_payload?.["الفصل"] ?? s.raw_payload?.["class_name"] ?? ""))
          .filter(Boolean)
      ).size,
    }),
    [cohortStudents]
  );

  const canOpen = useCallback(
    (s: TourStep) => !s.roles || s.roles.includes(userRole),
    [userRole]
  );

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.min(STEPS.length - 1, Math.max(0, next));
      setStep(clamped);
      const s = STEPS[clamped];
      if (!canOpen(s)) return; // narrate restricted section in place
      if (s.openProfile) {
        if (high) onOpenProfile(high);
        else onNavigateTab("students");
      } else if (s.tab) {
        onNavigateTab(s.tab);
      }
      // landing/login: explained without logging the presenter out
    },
    [canOpen, high, onNavigateTab, onOpenProfile]
  );

  // Prefetch the high-risk student's plan so the plan step renders instantly.
  useEffect(() => {
    if (high && preparedFor.current !== high.student_id) {
      preparedFor.current = high.student_id;
      onPreparePlan(high);
    }
    cardRef.current?.focus();
    // Run once on mount; cohort identity is fixed for the tour session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Highlight the step's anchor region (best-effort; pages load lazily).
  useEffect(() => {
    const anchor = STEPS[step].anchor;
    if (!anchor) return;
    let el: HTMLElement | null = null;
    let timer = 0;
    let tries = 0;
    const apply = () => {
      el = document.querySelector<HTMLElement>(anchor);
      if (!el) {
        if (tries < 12) {
          tries += 1;
          timer = window.setTimeout(apply, 250);
        }
        return;
      }
      el.style.outline = "3px solid #F3B544";
      el.style.outlineOffset = "4px";
      el.style.borderRadius = "16px";
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    apply();
    return () => {
      window.clearTimeout(timer);
      if (el) {
        el.style.outline = "";
        el.style.outlineOffset = "";
      }
    };
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;
      if (e.key === "Escape") onClose();
      else if (typing) return;
      // RTL: «التالي» is visually leftward.
      else if (e.key === "ArrowLeft") goTo(step + 1);
      else if (e.key === "ArrowRight") goTo(step - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, goTo, onClose]);

  const narration: Record<string, string> = {
    landing:
      "نبدأ من الصفحة الرئيسية: تعريف بسند ومشكلة التسرب والتراجع المبكر، ومؤسسو المشروع — واجهة الزائر قبل الدخول.",
    login:
      "الدخول برمز يصل للبريد، ولكل دور نطاقه: الإدارة ترى الكل، المعلم فصله، المرشد المتابعة، وولي الأمر ملف ابنه فقط.",
    dashboard:
      counts.total > 0
        ? `الدفعة الآن ${counts.total} طالبًا: ${counts.high} خطورة عالية، ${counts.medium} متوسطة، ${counts.low} منخفضة — مؤشرات حية ومركز نجاح في شاشة واحدة.`
        : "لا دفعة محمّلة بعد؛ عند تحميل الطلاب تظهر هنا مؤشرات الخطورة ومركز النجاح بأرقام حقيقية.",
    students:
      "جدول كل الطلاب: بحث وتصفية بالفصل والخطورة وترتيب — ومن أي صف نفتح ملف الطالب مباشرة.",
    profile: high
      ? `هذا ${studentName(high)} (${high.student_id}) — أعلى خطورة: ${Math.round(high.risk_percent)}% (${riskLabelAr(high.risk_level, true)}). درجاته وغيابه وأسباب خطورته ومحاكاة «ماذا لو؟» وتدخلاته في ملف واحد، والقرار للمرشد.`
      : "ملف الطالب يجمع درجاته وغيابه وأسباب خطورته ومحاكاة «ماذا لو؟» وتدخلاته — والقرار دائمًا للمرشد.",
    entry:
      "إدخال طالب يدويًا أو رفع ملف دفعة كاملة، فيحسب النموذج الخطورة فورًا ويقترح الخطوة التالية — بلا انتظار نهاية الفصل.",
    ai:
      "التنبيهات المبكرة تجيب: من تراجع ولماذا؟ عوامل رفعت أو خفضت خطورة كل طالب بالعربية، قبل أن يتحول التراجع لرسوب.",
    notifications:
      "مركز الإشعارات يجمع ما يحتاج انتباهك حسب دورك: خطورة عالية وتراجع وبيانات ناقصة وتقارير، مع شارة غير المقروء وتعليم كمقروء.",
    kanban:
      "لوحة كانبان تحوّل التنبيه لعمل: بطاقات تدخل ومتابعة تُسحب بين المراحل حتى الإغلاق، فلا يضيع طالب بين الاجتماعات.",
    calendar:
      "التقويم ينظم مواعيد المتابعات والجلسات القادمة، حتى يعرف كل مرشد ما عليه هذا الأسبوع.",
    plan:
      "لكل طالب عالي الخطورة خطة تحسين 3 أسابيع: إجراءات أول 48 ساعة، مراحل أسبوعية، ومؤشرات قياس واضحة للتقدم.",
    reports:
      "تقارير PDF شهرية لولي الأمر والإدارة، برقم تقرير ورمز QR للتحقق من الأصالة دون كشف بيانات الطالب.",
    evaluation:
      "دقة النظام معلنة لا مخفية: اختبار محجوب وتحقق متقاطع وخطوط أساس وعتبة قرار وانحراف وعدالة — بأرقام وحدود صريحة.",
    automation:
      "الأتمتة تشغّل خطوط المزامنة والتقارير الشهرية بمواعيد، مع اعتمادات بشرية قبل أي إرسال — الإنسان في الحلقة دائمًا.",
    users:
      "إدارة المستخدمين: إضافة الحسابات وتحديد الدور ونطاق الوصول (الكل/فصل/طالب) وتفعيل أو إيقاف — الخصوصية من التصميم.",
    structure:
      counts.classes > 0
        ? `هيكل المدرسة: الصفوف والفصول (${counts.classes} فصلًا في الدفعة الحالية) والمعلمون والمشرفون، وكل بطاقة مرتبطة بطلابها وخطورتها.`
        : "هيكل المدرسة: الصفوف والفصول والمعلمون والمشرفون في بطاقات مرتبطة بالطلاب ومتوسط خطورة كل فصل.",
    architecture:
      "مكونات النظام: واجهة عربية، خادم تنبؤ، جداول بيانات للمزامنة، وتقارير — مع أمان وصلاحيات وسجل نشاط.",
    methodology:
      "نختم بالمنهجية: كيف يُدرَّب النموذج ويُفسَّر ويُتحقق منه، وحدوده المعلنة — سند أداة إنذار مبكر، والقرار التربوي للإنسان.",
  };

  const current = STEPS[step];
  const Icon = current.icon;
  const restricted = !canOpen(current);
  const examples = [
    { label: "عالية", student: high, tone: "bg-rose-50 text-rose-700 ring-rose-200" },
    { label: "متوسطة", student: medium, tone: "bg-amber-50 text-amber-800 ring-amber-200" },
    { label: "منخفضة", student: low, tone: "bg-teal-50 text-teal-700 ring-teal-100" },
  ].filter((e) => e.student);
  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div
      className="no-print fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3 sm:px-6 sm:pb-5"
      role="dialog"
      aria-modal="false"
      aria-label="جولة عرض تقديمي"
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        className="anim-rise scene-3d w-full max-w-3xl overflow-hidden rounded-3xl bg-navy-900/95 p-5 text-white shadow-2xl ring-1 ring-white/15 backdrop-blur outline-none"
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400 px-3 py-1 text-[13px] font-extrabold text-navy-900">
            <Presentation className="h-3.5 w-3.5" aria-hidden /> جولة عرض
          </span>
          <span className="text-xs font-bold text-navy-100">
            الخطوة <span className="ltr-num">{step + 1}</span> من{" "}
            <span className="ltr-num">{STEPS.length}</span> ·{" "}
            <span className="ltr-num">{progressPct}%</span>
          </span>
          <label className="ms-auto flex items-center gap-2 text-xs font-bold text-navy-100">
            <span className="hidden sm:inline">اقفز إلى:</span>
            <select
              value={step}
              onChange={(e) => goTo(Number(e.target.value))}
              aria-label="القفز إلى خطوة في الجولة"
              className="min-h-[40px] max-w-[11rem] rounded-btn bg-white/10 px-2.5 py-1.5 text-sm font-extrabold text-white ring-1 ring-white/20 [&>option]:text-navy-900"
            >
              {STEPS.map((s, i) => (
                <option key={s.id} value={i}>
                  {i + 1}. {s.titleAr}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={onClose}
            aria-label="إنهاء الجولة (Esc)"
            className="inline-flex items-center gap-1 rounded-btn bg-white/10 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" aria-hidden /> إنهاء الجولة
          </button>
        </div>

        <div
          className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          aria-label="تقدم الجولة"
        >
          <div
            className="h-full rounded-full bg-gradient-to-l from-gold-400 to-teal-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div key={current.id} className="anim-rise">
          <h3 className="flex items-center gap-2.5 font-display text-xl font-extrabold">
            <span
              aria-hidden
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/12 ring-1 ring-white/20 transition-transform duration-300 [transform:rotateX(10deg)_rotateY(-12deg)]"
            >
              <Icon className="h-6 w-6 text-gold-400" />
            </span>
            {current.titleAr}
            {restricted && (
              <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[13px] font-extrabold text-gold-400 ring-1 ring-white/20">
                قسم بصلاحية خاصة — شرح فقط لحسابك
              </span>
            )}
          </h3>
          <p className="mt-2.5 text-base leading-relaxed text-navy-50" aria-live="polite">
            {narration[current.id]}
          </p>
        </div>

        {current.id === "profile" && examples.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="أمثلة من الدفعة الحالية">
            {examples.map(({ label, student, tone }) => (
              <li
                key={label}
                className={`rounded-full px-3 py-1 text-[13px] font-extrabold ring-1 ${tone}`}
              >
                خطورة {label}: {studentName(student as CohortStudentItem)} ·{" "}
                <span className="ltr-num">
                  {Math.round((student as CohortStudentItem).risk_percent)}%
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => goTo(step - 1)}
            disabled={step === 0}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-btn bg-white/10 px-4 py-2 text-sm font-extrabold text-white hover:bg-white/20 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden /> السابق
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => goTo(step + 1)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-btn bg-gradient-to-l from-teal-600 to-teal-500 px-5 py-2 text-sm font-extrabold text-white hover:brightness-110"
            >
              التالي: {STEPS[step + 1].titleAr.split("—")[0].trim()}
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-btn bg-gold-400 px-5 py-2 text-sm font-extrabold text-navy-900 hover:brightness-105"
            >
              إنهاء الجولة — شكرًا لحسن استماعكم
            </button>
          )}
          <div className="ms-auto flex max-w-full flex-wrap items-center gap-1" role="group" aria-label="خطوات الجولة">
            {STEPS.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`الخطوة ${i + 1}: ${s.titleAr}`}
                aria-current={i === step ? "step" : undefined}
                title={s.titleAr}
                className={`!min-h-0 rounded-full transition-all ${
                  i === step
                    ? "h-2.5 w-7 bg-gold-400"
                    : i < step
                      ? "h-2.5 w-2.5 bg-teal-500 hover:bg-teal-400"
                      : "h-2.5 w-2.5 bg-white/25 hover:bg-white/50"
                }`}
              />
            ))}
          </div>
          <span className="hidden text-[13px] font-semibold text-navy-100 lg:inline">
            الأسهم للتنقل · Esc للإنهاء
          </span>
        </div>
      </div>
    </div>
  );
}
