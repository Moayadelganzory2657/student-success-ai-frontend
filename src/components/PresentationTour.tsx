import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  Gauge,
  LayoutDashboard,
  Lightbulb,
  Presentation,
  SlidersHorizontal,
  UserRoundSearch,
  X,
} from "lucide-react";
import { isRiskLevel, riskLabelAr } from "../lib/arabic";
import { studentName } from "./widgets";
import type { CohortStudentItem } from "../types/api";

/**
 * «جولة عرض» — guided presentation mode over the real loaded cohort.
 * Each step navigates through the existing tab routing (dashboard →
 * high-risk student profile → explainability → what-if → improvement
 * plan → reports/QR → model evaluation), highlights the relevant region
 * when a [data-tour] anchor exists, and narrates in Arabic with real
 * numbers from the cohort. The overlay is a bottom card only, so the
 * page stays visible and usable; Esc or the close button exits.
 */

export type TourTab = "dashboard" | "plan" | "reports" | "evaluation";

interface TourStep {
  id: string;
  titleAr: string;
  icon: typeof Gauge;
  /** CSS selector of the region to highlight, when present on the page. */
  anchor?: string;
}

const STEPS: TourStep[] = [
  { id: "kpis", titleAr: "مؤشرات الدفعة", icon: LayoutDashboard, anchor: '[data-tour="kpis"]' },
  { id: "student", titleAr: "طالب بخطورة عالية", icon: UserRoundSearch, anchor: '[data-tour="profile"]' },
  { id: "explain", titleAr: "لماذا هذه الخطورة؟", icon: Lightbulb, anchor: '[data-tour="explain"]' },
  { id: "whatif", titleAr: "محاكاة «ماذا لو؟»", icon: SlidersHorizontal, anchor: '[data-tour="whatif"]' },
  { id: "plan", titleAr: "خطة التحسين", icon: ClipboardList, anchor: '[data-tour="plan"]' },
  { id: "report", titleAr: "التقرير والتحقق برمز QR", icon: FileCheck2, anchor: '[data-tour="reports"]' },
  { id: "evaluation", titleAr: "تقييم النموذج والجودة", icon: Gauge, anchor: '[data-tour="evaluation"]' },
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
}: {
  cohortStudents: CohortStudentItem[];
  onNavigateTab: (tab: TourTab) => void;
  onOpenProfile: (student: CohortStudentItem) => void;
  /** Prefetch the improvement plan without navigating (step 5 shows it). */
  onPreparePlan: (student: CohortStudentItem) => void;
  onClose: () => void;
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
    }),
    [cohortStudents]
  );

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.min(STEPS.length - 1, Math.max(0, next));
      setStep(clamped);
      const id = STEPS[clamped].id;
      if (id === "kpis") onNavigateTab("dashboard");
      else if (id === "student" || id === "explain" || id === "whatif") {
        if (high) onOpenProfile(high);
        else onNavigateTab("dashboard");
      } else if (id === "plan") onNavigateTab("plan");
      else if (id === "report") onNavigateTab("reports");
      else if (id === "evaluation") onNavigateTab("evaluation");
    },
    [high, onNavigateTab, onOpenProfile]
  );

  // Start on the dashboard; prefetch the high-risk student's plan in the
  // background so the plan step renders instantly.
  useEffect(() => {
    onNavigateTab("dashboard");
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
    kpis:
      counts.total > 0
        ? `نبدأ من الصورة الكاملة: الدفعة المحمّلة الآن ${counts.total} طالبًا، منهم ${counts.high} بخطورة عالية يحتاجون متابعة فورية، و${counts.medium} بخطورة متوسطة، و${counts.low} بخطورة منخفضة. المؤشرات هنا من بيانات حقيقية محمّلة، لا أرقام عرض.`
        : "لا توجد دفعة محمّلة في هذه الجلسة بعد؛ المؤشرات المعروضة من العينة المرجعية. حمّل دفعة من جدول البيانات أو الإدخال لتجري الجولة على طلاب حقيقيين.",
    student: high
      ? `هذا ${studentName(high)} (${high.student_id}) — أعلى خطورة في الدفعة: ${Math.round(high.risk_percent)}% (${riskLabelAr(high.risk_level, true)}). ${high.suggested_next_step ? `الخطوة المقترحة فورًا: ${high.suggested_next_step}` : "من ملفه يرى المرشد الدرجات والغياب وسجل التدخلات في مكان واحد."}`
      : "عند تحميل دفعة، تفتح الجولة هنا ملف الطالب الأعلى خطورة مباشرة.",
    explain: high
      ? `النموذج لا يكتفي برقم: يشرح أهم أسباب الخطورة لهذا الطالب${high.top_risk_drivers ? ` — أبرزها: ${high.top_risk_drivers}` : ""}. هكذا يعرف المرشد أين يتدخل بالضبط، ويبقى القرار التربوي بيده.`
      : "قسم التفسير يعرض أهم العوامل التي رفعت أو خفضت خطورة كل طالب، بلغة عربية واضحة.",
    whatif:
      "محاكاة «ماذا لو؟» تجيب: ماذا لو قلّ الغياب أو زادت المذاكرة؟ حرّك المنزلقات داخل الصفحة أثناء العرض لترى أثر كل عامل على مؤشر الخطورة قبل الالتزام بخطة.",
    plan:
      "لكل طالب عالي الخطورة خطة تحسين لثلاثة أسابيع: إجراءات فورية خلال 48 ساعة، ومراحل أسبوعية، ومؤشرات قياس قابلة للمتابعة — مبنية على أسباب خطورته هو، لا قالبًا عامًا.",
    report:
      "التقارير الشهرية تُولّد بصيغة PDF وتُرسل لولي الأمر عبر جهات الاتصال، وكل تقرير يحمل رقمًا ورمز QR للتحقق من أصالته دون كشف أي بيانات طالب للعامة.",
    evaluation:
      "أخيرًا الشفافية العلمية: أداء النماذج على بيانات اختبار محجوبة، التحقق المتقاطع، خطوط الأساس، تحليل العتبة، انحراف البيانات، وفحص العدالة — بأرقام صريحة وحدود معلنة.",
  };

  const current = STEPS[step];
  const Icon = current.icon;
  const examples = [
    { label: "عالية", student: high, tone: "bg-rose-50 text-rose-700 ring-rose-200" },
    { label: "متوسطة", student: medium, tone: "bg-amber-50 text-amber-800 ring-amber-200" },
    { label: "منخفضة", student: low, tone: "bg-teal-50 text-teal-700 ring-teal-100" },
  ].filter((e) => e.student);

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
        className="w-full max-w-3xl rounded-3xl bg-navy-900/95 p-5 text-white shadow-2xl ring-1 ring-white/15 backdrop-blur outline-none"
      >
        <div className="mb-3 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400 px-3 py-1 text-[13px] font-extrabold text-navy-900">
            <Presentation className="h-3.5 w-3.5" aria-hidden /> جولة عرض
          </span>
          <span className="text-xs font-bold text-navy-100">
            الخطوة <span className="ltr-num">{step + 1}</span> من{" "}
            <span className="ltr-num">{STEPS.length}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="إنهاء الجولة (Esc)"
            className="ms-auto inline-flex items-center gap-1 rounded-btn bg-white/10 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-white/20"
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
            className="h-full rounded-full bg-gradient-to-l from-gold-400 to-teal-500 transition-all duration-300"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        <h3 className="flex items-center gap-2 font-display text-xl font-extrabold">
          <Icon className="h-6 w-6 text-gold-400" aria-hidden /> {current.titleAr}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-navy-50">{narration[current.id]}</p>

        {current.id === "student" && examples.length > 0 && (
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
            className="inline-flex items-center gap-1 rounded-btn bg-white/10 px-4 py-2 text-sm font-extrabold text-white hover:bg-white/20 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden /> السابق
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => goTo(step + 1)}
              className="inline-flex items-center gap-1 rounded-btn bg-gradient-to-l from-teal-600 to-teal-500 px-5 py-2 text-sm font-extrabold text-white hover:brightness-110"
            >
              التالي <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-btn bg-gold-400 px-5 py-2 text-sm font-extrabold text-navy-900 hover:brightness-105"
            >
              إنهاء الجولة
            </button>
          )}
          <div className="ms-auto flex items-center gap-1.5" aria-hidden>
            {STEPS.map((s, i) => (
              <span
                key={s.id}
                className={`h-2 rounded-full transition-all ${
                  i === step ? "w-6 bg-gold-400" : i < step ? "w-2 bg-teal-500" : "w-2 bg-white/25"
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
