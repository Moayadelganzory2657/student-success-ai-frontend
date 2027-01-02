import { useState } from "react";
import {
  BookOpen,
  BrainCircuit,
  CalendarDays,
  CheckSquare,
  Download,
  HeartHandshake,
  Printer,
  ShieldAlert,
  Target,
} from "lucide-react";
import { downloadTextFile } from "../api/client";
import { DriverAttributionBars } from "../components/DriverAttributionBars";
import { RiskBadge } from "../components/RiskBadge";
import type { SinglePredictionResponse, StudentImprovementPlan } from "../types/api";
import { horizonLabelAr, riskLabelAr, stageLabelAr } from "../lib/arabic";

interface ImprovementPlanPageProps {
  activePrediction: SinglePredictionResponse | null;
  activePlan: StudentImprovementPlan | null;
  onNavigateEntry: () => void;
}

function buildPlanMarkdown(plan: StudentImprovementPlan): string {
  const lines: string[] = [
    `# خطة تحسين الطالب المباشرة — ${plan.student_id}`,
    `- **الأفق التنبؤي:** ${horizonLabelAr(plan.horizon)}`,
    `- **نسبة ومستوى الخطورة:** ${plan.risk_percent.toFixed(1)}% (خطورة ${riskLabelAr(plan.risk_level)}) — ${plan.priority_tier_ar}`,
    "",
    "## الملخص التنفيذي",
    plan.executive_summary_ar,
    "",
    "## دورة الذكاء الاصطناعي الوكيلي التعلّمي",
    ...plan.agentic_ai_workflow.map(
      (s) => `- **${s.title_ar}** (${s.course_reference}): ${s.summary_ar}`
    ),
    "",
    "## إجراءات التدخل الفورية (خلال 48 ساعة)",
    ...plan.immediate_actions_48h.map(
      (a) => `- **${a.role_ar}:** ${a.action_ar} [${a.source_ids.join(", ")}]`
    ),
    "",
    "## خطة المعالم الأسبوعية (3 أسابيع)",
    "| الأسبوع | المحور | مهمة الطالب | مهمة المعلم/المرشد | دور الأسرة | مؤشر التحقق |",
    "| :--- | :--- | :--- | :--- | :--- | :--- |",
    ...plan.weekly_milestones.map(
      (w) =>
        `| الأسبوع ${w.week_number} | ${w.focus_ar} | ${w.student_task_ar} | ${w.educator_task_ar} | ${w.family_task_ar} | ${w.target_kpi_ar} |`
    ),
    "",
    "## مؤشرات الأداء القابلة للقياس",
    ...plan.measurable_kpis.map(
      (k) => `- **${k.metric_ar}:** الأساس (${k.baseline}) -> المستهدف (${k.target}) خلال (${k.timeline})`
    ),
    "",
    "## المراجع العلمية المحققة (بأسلوب APA)",
    ...plan.grounded_citations.map(
      (c) => `- **[${c.source_id}]** ${c.citation_apa} — الملف المحلي: \`${c.local_file}\``
    ),
    "",
    `> ${plan.human_in_the_loop_notice_ar}`,
  ];
  return lines.join("\n");
}

export function ImprovementPlanPage({
  activePrediction,
  activePlan,
  onNavigateEntry,
}: ImprovementPlanPageProps) {
  const [tab, setTab] = useState<"plan" | "measure" | "method">("plan");
  if (!activePlan) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
        <Target className="mx-auto h-10 w-10 text-emerald-800" />
        <h3 className="mt-3 text-lg font-extrabold text-zinc-900">
          لم يتم تحديد طالب لعرض خطة التحسين بعد
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          أدخل بيانات طالب في صفحة «إدخال البيانات» أو اختر طالباً من لوحة المعلومات لبناء خطته المباشرة.
        </p>
        <button
          type="button"
          onClick={onNavigateEntry}
          className="mt-4 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-900"
        >
          الانتقال إلى إدخال بيانات الطالب
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-tour="plan">
      {/* Header Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-bold text-white ltr-num">
                {activePlan.student_id}
              </span>
              <RiskBadge level={activePlan.risk_level} percent={activePlan.risk_percent} />
              <span className="rounded-full bg-emerald-50/70 px-3 py-1 text-xs font-bold text-emerald-900">
                {activePlan.priority_tier_ar}
              </span>
            </div>
            <h2 className="mt-3 text-xl font-extrabold text-zinc-900">
              خطة التحسين الفردية المباشرة (3 أسابيع)
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {activePlan.executive_summary_ar}
            </p>
            <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-amber-800">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {activePlan.human_in_the_loop_notice_ar}
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              طباعة الخطة
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  buildPlanMarkdown(activePlan),
                  `improvement_plan_${activePlan.student_id}.md`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
            >
              <Download className="h-4 w-4" />
              تنزيل ملف نصي منسق
            </button>
          </div>
        </div>
      </div>

      {/* One panel at a time; all panels print */}
      <div className="no-print flex flex-wrap gap-2" role="tablist" aria-label="أقسام الخطة">
        {([
          { id: "plan", label: "الإجراءات والجدول" },
          { id: "measure", label: "المؤشرات والتدخلات" },
          { id: "method", label: "المنهج والمراجع" },
        ] as const).map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[48px] rounded-xl px-5 text-sm font-extrabold transition ${tab === t.id ? "bg-zinc-900 text-white" : "border border-slate-300 bg-white text-slate-700 hover:border-emerald-700"}`}>
            {t.label}
          </button>
        ))}
      </div>
      <div className={tab === "plan" ? "space-y-6" : "hidden space-y-6 print:block"}>
      {/* Immediate 48h Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <CheckSquare className="h-5 w-5 text-rose-600" />
          <h3 className="text-base font-extrabold text-zinc-900">
            إجراءات الاستجابة العاجلة خلال 48 ساعة
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activePlan.immediate_actions_48h.map((act, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-zinc-900">{act.role_ar}</span>
                <div className="flex flex-wrap gap-1">
                  {act.source_ids.map((sid) => (
                    <span
                      key={sid}
                      className="rounded bg-emerald-50 px-2 py-0.5 text-[13px] font-bold text-emerald-900 ltr-num"
                    >
                      {sid}
                    </span>
                  ))}
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">{act.action_ar}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 3-Week Milestones */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-zinc-800" />
          <h3 className="text-base font-extrabold text-zinc-900">
            خطة المعالم الأسبوعية (3 أسابيع)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5">الأسبوع</th>
                <th className="px-3 py-2.5">التركيز</th>
                <th className="px-3 py-2.5">مهمة الطالب</th>
                <th className="px-3 py-2.5">مهمة المعلم والمرشد</th>
                <th className="px-3 py-2.5">دور الأسرة</th>
                <th className="px-3 py-2.5">المعيار المستهدف</th>
              </tr>
            </thead>
            <tbody>
              {activePlan.weekly_milestones.map((w) => (
                <tr key={w.week_number} className="border-b border-slate-100 align-top">
                  <td className="px-3 py-3 font-extrabold text-zinc-900 whitespace-nowrap">
                    الأسبوع {w.week_number}
                  </td>
                  <td className="px-3 py-3 font-bold text-emerald-900">{w.focus_ar}</td>
                  <td className="px-3 py-3 text-slate-700">{w.student_task_ar}</td>
                  <td className="px-3 py-3 text-slate-700">{w.educator_task_ar}</td>
                  <td className="px-3 py-3 text-slate-700">{w.family_task_ar}</td>
                  <td className="px-3 py-3 font-semibold text-zinc-900">{w.target_kpi_ar}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      </div>
      <div className={tab === "measure" ? "space-y-6" : "hidden space-y-6 print:block"}>
      {/* Local Drivers if present */}
      {activePrediction && activePrediction.top_drivers.length > 0 && (
        <DriverAttributionBars drivers={activePrediction.top_drivers} />
      )}

      {/* Measurable KPIs & Grounded Interventions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Target className="h-5 w-5 text-emerald-800" />
            <h3 className="text-base font-extrabold text-zinc-900">
              مؤشرات القياس المستهدفة
            </h3>
          </div>
          <div className="space-y-2.5">
            {activePlan.measurable_kpis.map((kpi, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-bold text-zinc-900">{kpi.metric_ar}</div>
                  <div className="text-[13px] text-slate-500">المدة: {kpi.timeline}</div>
                </div>
                <div className="flex items-center gap-2 ltr-num">
                  <span className="rounded bg-slate-200 px-2 py-0.5 text-slate-700">
                    {kpi.baseline}
                  </span>
                  <span>→</span>
                  <span className="rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                    {kpi.target}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <HeartHandshake className="h-5 w-5 text-zinc-800" />
            <h3 className="text-base font-extrabold text-zinc-900">
              التدخلات المؤصلة في الخدمة الاجتماعية وعلم النفس السلوكي
            </h3>
          </div>
          <div className="space-y-3">
            {[
              ...activePlan.social_work_interventions,
              ...activePlan.behavioral_psychology_interventions,
            ].map((rec) => (
              <div key={rec.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-zinc-900">{rec.category_ar}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[13px] font-bold ${
                      rec.domain === "social_work"
                        ? "bg-indigo-50 text-indigo-800"
                        : "bg-emerald-50/70 text-emerald-900"
                    }`}
                  >
                    {rec.domain === "social_work" ? "الخدمة الاجتماعية" : "علم النفس السلوكي"}
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed text-slate-700">{rec.detail_ar}</p>
                <div className="mt-1.5 text-[13px] font-semibold text-slate-500">
                  الإطار: {rec.framework_name_ar} | المراجع:{" "}
                  <span className="ltr-num">{rec.source_ids.join(", ")}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      </div>
      <div className={tab === "method" ? "space-y-6" : "hidden space-y-6 print:block"}>
      {/* 4-Stage Learning Agentic AI Workflow */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <BrainCircuit className="h-5 w-5 text-emerald-800" />
          <h3 className="text-base font-extrabold text-zinc-900">
            سير عمل الذكاء الاصطناعي الوكيلي التعلّمي (المنهج المعتمد)
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {activePlan.agentic_ai_workflow.map((stage, idx) => (
            <div
              key={stage.stage_id}
              className="rounded-xl border border-emerald-100 bg-gradient-to-b from-teal-50/60 to-white p-4"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900 text-xs font-extrabold text-white ltr-num">
                  {idx + 1}
                </span>
                <span className="text-[13px] font-semibold text-emerald-800">
                  {stageLabelAr(stage.stage_key)}
                </span>
              </div>
              <h4 className="mt-2 text-sm font-bold text-zinc-950">{stage.title_ar}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{stage.summary_ar}</p>
              <p className="mt-2 text-[13px] font-semibold text-slate-500">
                المرجع: {stage.course_reference}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Citations & HITL */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-emerald-800" />
          <h3 className="text-base font-extrabold text-zinc-900">
            المراجع العلمية الموثقة والمحفوظة محلياً
          </h3>
        </div>
        <ul className="space-y-2 text-xs text-slate-700">
          {activePlan.grounded_citations.map((c) => (
            <li key={c.source_id} className="rounded-lg bg-slate-50 p-3">
              <span className="ml-2 rounded bg-zinc-900 px-2 py-0.5 font-bold text-white ltr-num">
                {c.source_id}
              </span>
              <span className="ltr-num">{c.citation_apa}</span>
              <div className="mt-1 text-[13px] text-emerald-900 ltr-num">
                المسار المحلي: {c.local_file}
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>{activePlan.human_in_the_loop_notice_ar}</span>
        </div>
      </div>
      </div>
    </div>
  );
}
