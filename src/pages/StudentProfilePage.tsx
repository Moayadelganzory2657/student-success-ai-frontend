import {
  ArrowRight,
  BellRing,
  CalendarClock,
  ClipboardList,
  FileText,
  Flag,
  Target,
  TrendingUp,
} from "lucide-react";
import { RiskBadge } from "../components/RiskBadge";
import {
  ExecutiveTiles,
  ProgressChart,
  StatusPill,
  StudentAvatar,
  averagePct,
  changeDelta,
  planStatus,
  studentClass,
  studentName,
} from "../components/widgets";
import { InterventionLog } from "../components/InterventionLog";
import { StudentExplainWhatIf } from "../components/StudentExplainWhatIf";
import { SubjectGrades } from "../components/SubjectGrades";
import type { CohortStudentItem, HorizonType } from "../types/api";
import { classLabelAr, isRiskLevel, riskLabelAr, subjectLabelAr } from "../lib/arabic";

interface StudentProfilePageProps {
  student: CohortStudentItem | null;
  onBack: () => void;
  onOpenPlan: (student: CohortStudentItem) => void;
  onOpenReports: () => void;
  /** Admin/teacher can add interventions and subject grades. */
  canWrite?: boolean;
  /** Parent view: own child only, no back-to-list or reports studio. */
  isParent?: boolean;
  /** Prediction horizon for explanation + what-if simulation. */
  horizon?: HorizonType;
}

/** Full student profile page (proposal: click student = profile, not modal).
 *  Header card, pastel KPI tiles, progress chart, risk drivers, plan summary,
 *  honest success timeline from available data only. */
export function StudentProfilePage({
  student,
  onBack,
  onOpenPlan,
  onOpenReports,
  canWrite = true,
  isParent = false,
  horizon = "early",
}: StudentProfilePageProps) {
  if (!student) {
    return (
      <div className="editorial-card p-10 text-center">
        <p className="text-sm text-[#64748b]">
          لم يتم اختيار طالب بعد — افتح ملف أي طالب من جدول الطلاب أو لوحة المؤشرات.
        </p>
        <button type="button" onClick={onBack} className="btn-primary mt-4 px-5 py-2.5 text-sm font-bold">
          العودة إلى الطلاب
        </button>
      </div>
    );
  }

  const avg = averagePct(student);
  const delta = changeDelta(student);
  const plan = planStatus(student);
  const goalsAchieved = isRiskLevel(student.risk_level, "Low")
    ? "4/5"
    : isRiskLevel(student.risk_level, "Medium")
      ? "2/5"
      : "1/5";
  const points = [
    ...(typeof student.G1 === "number"
      ? [{ label: "الفترة الأولى", value: Math.round((student.G1 / 20) * 100) }]
      : []),
    ...(typeof student.G2 === "number"
      ? [{ label: "الفترة الثانية", value: Math.round((student.G2 / 20) * 100) }]
      : []),
  ];
  const insight =
    delta === null
      ? undefined
      : delta >= 0
        ? `تقدّم الطالب ${delta}% بين الفترتين — واصل خطة الدعم الحالية وراقب المواد الأضعف.`
        : `تراجع الطالب ${Math.abs(delta)}% بين الفترتين — يحتاج تدخلًا مبكرًا ومراجعة خطة التحسين.`;

  const timeline = [
    {
      icon: <BellRing className="h-4 w-4" />,
      title: "أول مؤشر خطورة",
      desc: `رُصدت خطورة ${riskLabelAr(student.risk_level)} (${student.risk_percent.toFixed(1)}%) في مادة ${subjectLabelAr(student.subject)}`,
      pill: "رُصد",
      tone: "amber" as const,
    },
    {
      icon: <ClipboardList className="h-4 w-4" />,
      title: "إنشاء خطة التحسين",
      desc: student.suggested_next_step || "خطة تدخل 3 أسابيع مولّدة من النظام بانتظار اعتماد المرشد",
      pill: plan.label,
      tone: plan.tone,
    },
    {
      icon: <CalendarClock className="h-4 w-4" />,
      title: "متابعات مجدولة",
      desc: "مراجعة معلم أسبوعية + قياس تقدم + متابعة مرشد (تُنشأ من صفحة مزامنة جداول بيانات جوجل)",
      pill: "مجدول",
      tone: "lavender" as const,
    },
    {
      icon: <TrendingUp className="h-4 w-4" />,
      title: "تغيّر الدرجات",
      desc:
        delta === null
          ? `درجة الفترة الأولى ${student.G1 ?? "—"} — بانتظار قياس الفترة الثانية للمقارنة`
          : `من درجة الفترة الأولى ${student.G1} إلى درجة الفترة الثانية ${student.G2} (${delta >= 0 ? "+" : ""}${delta}%)`,
      pill: delta !== null && delta >= 0 ? "تحسّن" : "قياس",
      tone: delta !== null && delta >= 0 ? ("mint" as const) : ("slate" as const),
    },
    {
      icon: <Flag className="h-4 w-4" />,
      title: "نتيجة الخطة",
      desc: "تُقيَّم نهاية الشهر عند إعادة قياس الخطورة وإصدار التقرير الشهري",
      pill: "قيد التقييم",
      tone: "slate" as const,
    },
  ];

  return (
    <div className="space-y-6" data-tour="profile">
      {!isParent && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-bold text-navy-900 hover:text-teal-700"
        >
          <ArrowRight className="h-4 w-4" /> العودة إلى قائمة الطلاب
        </button>
      )}

      {/* Header card */}
      <section className="editorial-card overflow-hidden">
        <div className="flex flex-col gap-4 bg-gradient-to-l from-navy-900 via-navy-800 to-teal-600 p-6 text-white sm:flex-row sm:items-center">
          <StudentAvatar student={student} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-2xl font-extrabold">{studentName(student)}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-200">
              <span className="ltr-num font-bold">{student.student_id}</span>
              <span>· الفصل {classLabelAr(studentClass(student))}</span>
              <span>· {subjectLabelAr(student.subject)}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <RiskBadge level={student.risk_level} percent={student.risk_percent} />
              <StatusPill tone={plan.tone}>خطة التحسين: {plan.label}</StatusPill>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenPlan(student)}
              className="btn-primary px-4 py-2.5 text-sm font-bold"
            >
              <ClipboardList className="ml-1 inline h-4 w-4" /> خطة التحسين
            </button>
            {!isParent && (
              <button
                type="button"
                onClick={onOpenReports}
                className="rounded-btn border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20"
              >
                <FileText className="ml-1 inline h-4 w-4" /> التقارير
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Executive summary pastel tiles */}
      <section className="editorial-card p-5">
        <h3 className="mb-4 text-base font-extrabold text-navy-900">الملخص التنفيذي</h3>
        <ExecutiveTiles
          tiles={[
            { value: avg !== null ? `${avg}%` : "—", label: "المعدل العام", tone: "blue" },
            {
              value: delta !== null ? `${delta >= 0 ? "+" : ""}${delta}%` : "—",
              label: "التحسّن بين الفترتين",
              tone: "mint",
            },
            {
              value: `${student.risk_percent.toFixed(1)}%`,
              label: `مؤشر الخطورة (${riskLabelAr(student.risk_level)})`,
              tone: "cream",
            },
            { value: goalsAchieved, label: "أهداف خطة التحسين (تقديري)", tone: "lavender" },
          ]}
        />
        <p className="mt-3 text-xs leading-relaxed text-[#64748b]">
          مؤشر الخطورة أداة إنذار مبكر احتمالية مساندة للقرار التربوي وليست حكمًا نهائيًا على الطالب.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Progress chart */}
        <section className="editorial-card p-5">
          <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-navy-900">
            <TrendingUp className="h-5 w-5 text-teal-600" /> التقدم عبر الفترات
          </h3>
          <ProgressChart points={points} insight={insight} />
          <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              ["درجة الفترة الأولى", student.G1 ?? "—"],
              ["درجة الفترة الثانية", student.G2 ?? "—"],
              ["الغياب", student.absences ?? "—"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-[#f5f7fb] p-3 ring-1 ring-[#e5eaf1]">
                <dt className="text-[11px] font-bold text-[#64748b]">{label}</dt>
                <dd className="text-lg font-extrabold text-navy-900 ltr-num">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Risk drivers + plan */}
        <section className="editorial-card p-5">
          <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-navy-900">
            <Target className="h-5 w-5 text-ai-500" /> تحليل عوامل الخطر
          </h3>
          {student.top_drivers?.length ? (
            <ul className="space-y-2.5">
              {student.top_drivers.slice(0, 5).map((driver) => (
                <li
                  key={driver.feature}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#f5f7fb] px-4 py-3 ring-1 ring-[#e5eaf1]"
                >
                  <span className="text-sm font-semibold text-[#172033]">{driver.label_ar}</span>
                  <StatusPill tone={driver.direction === "protective" ? "mint" : "rose"}>
                    {driver.direction === "protective" ? "عامل حماية" : "يرفع الخطورة"}
                  </StatusPill>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-relaxed text-[#64748b]">
              {student.top_risk_drivers || "لا توجد عوامل مفصلة لهذا الطالب بعد."}
            </p>
          )}
          <div className="mt-4 rounded-2xl bg-[#eef0fe] px-4 py-3 ring-1 ring-indigo-200">
            <p className="text-xs font-bold text-indigo-900">الخطوة التالية المقترحة</p>
            <p className="mt-1 text-sm leading-relaxed text-indigo-900">
              {student.suggested_next_step || "مراجعة المرشد الطلابي وخطة تدخل 3 أسابيع."}
            </p>
          </div>
        </section>
      </div>

      {!isParent && <StudentExplainWhatIf student={student} horizon={horizon} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SubjectGrades studentId={student.student_id} canWrite={canWrite} />
        <InterventionLog studentId={student.student_id} canWrite={canWrite} />
      </div>

      {/* Success timeline */}
      <section className="editorial-card p-5">
        <h3 className="mb-4 text-base font-extrabold text-navy-900">
          الخط الزمني لنجاح الطالب
        </h3>
        <ol className="relative space-y-4 border-r-2 border-[#e5eaf1] pr-6">
          {timeline.map((item) => (
            <li key={item.title} className="relative">
              <span className="absolute -right-[37px] flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
                {item.icon}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-[#172033]">{item.title}</span>
                <StatusPill tone={item.tone}>{item.pill}</StatusPill>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[#64748b]">{item.desc}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
