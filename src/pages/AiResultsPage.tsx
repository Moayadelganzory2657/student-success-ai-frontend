import { useState } from "react";
import {
  AlertTriangle,
  Bot,
  DatabaseZap,
  ListChecks,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { ExecutiveTiles, StatusPill } from "../components/widgets";
import { ManagementQa } from "../components/ManagementQa";
import type {
  ClassSummaryStructuredResponse,
  CohortStudentItem,
  DataQualityResponse,
  HorizonType,
} from "../types/api";
import { confidenceLabelAr, monthLabelAr } from "../lib/arabic";

interface AiResultsPageProps {
  activeHorizon: HorizonType;
  cohortStudents: CohortStudentItem[];
  onOpenProfile: (student: CohortStudentItem) => void;
  onNavigateTab?: (tab: "kanban" | "calendar") => void;
}

/** AI Results (sidebar proposal): structured Gemini class summary (JSON keys
 *  from proposal), early-decline detection, data-quality monitor. */
export function AiResultsPage({ activeHorizon, cohortStudents, onOpenProfile, onNavigateTab }: AiResultsPageProps) {
  const [summary, setSummary] = useState<ClassSummaryStructuredResponse | null>(null);
  const [quality, setQuality] = useState<DataQualityResponse | null>(null);
  const [loading, setLoading] = useState<"summary" | "quality" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: "summary" | "quality") => {
    setLoading(kind);
    setError(null);
    try {
      if (kind === "summary") setSummary(await apiClient.classSummaryStructured(activeHorizon));
      else setQuality(await apiClient.dataQuality(activeHorizon));
    } catch (err) {
      setError(err instanceof APIClientError ? err.messageAr : "تعذر تنفيذ الطلب من الخادم.");
    } finally {
      setLoading(null);
    }
  };

  const stats = summary?.stats ?? {};
  const byId = new Map(cohortStudents.map((s) => [s.student_id, s]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <Bot className="h-6 w-6 text-ai-500" /> نتائج الذكاء الاصطناعي
          </h2>
          <p className="mt-1 text-sm text-[#64748b]">
            خطورة وتراجع مبكر وجودة بيانات — بلا أسماء في أي طلب، والقرار للمرشد.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading !== null}
            onClick={() => run("summary")}
            className="btn-ai px-4 py-2.5 text-sm font-bold disabled:opacity-60"
          >
            <Sparkles className="ml-1 inline h-4 w-4" />
            {loading === "summary" ? "جارٍ التحليل…" : "ملخص تنفيذي منظم (Gemini)"}
          </button>
          <button
            type="button"
            disabled={loading !== null}
            onClick={() => run("quality")}
            className="rounded-btn border border-[#e5eaf1] bg-white px-4 py-2.5 text-sm font-bold text-navy-900 hover:border-teal-600 disabled:opacity-60"
          >
            <DatabaseZap className="ml-1 inline h-4 w-4" />
            {loading === "quality" ? "جارٍ الفحص…" : "فحص جودة البيانات"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-card border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      <details className="editorial-card p-5">
        <summary className="cursor-pointer text-base font-extrabold text-navy-900">
          اسأل الإدارة وحوّل التنبيه إلى مهمة
        </summary>
        <div className="mt-5 space-y-4">
        {onNavigateTab && (
          <button
          type="button"
          onClick={() => onNavigateTab("kanban")}
          className="rounded-btn bg-gradient-to-l from-navy-900 to-teal-600 px-4 py-2.5 text-sm font-extrabold text-white"
          >
          <ListChecks className="ml-1 inline h-4 w-4" />
          حوّل التنبيه إلى مهمة في كانبان
          </button>
        )}
          <ManagementQa />
        </div>
      </details>

      {summary && (
        <>
          <section className="editorial-card p-5">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-navy-900">
                الملخص التنفيذي — {monthLabelAr(summary.month)}
              </h3>
              <StatusPill tone={summary.ai_used ? "lavender" : "amber"}>
                {summary.ai_used ? "Gemini" : "قالب احتياطي"}
              </StatusPill>
              <StatusPill tone="slate">الثقة: {confidenceLabelAr(summary.structured.confidence)}</StatusPill>
            </div>
            <ExecutiveTiles
              tiles={[
                { value: String(stats.total_students ?? "—"), label: "إجمالي الطلاب", tone: "blue" },
                { value: `${stats.avg_risk_percent ?? "—"}%`, label: "متوسط نسبة الخطورة", tone: "cream" },
                { value: String(stats.high_risk_count ?? "—"), label: "خطورة عالية", tone: "lavender" },
                { value: String(stats.avg_G1 ?? "—"), label: "متوسط درجة الفترة الأولى", tone: "mint" },
              ]}
            />
            <p className="mt-4 text-sm leading-relaxed text-[#172033]">
              {summary.structured.risk_summary}
            </p>
          </section>

          <details className="editorial-card p-5">
            <summary className="cursor-pointer text-base font-extrabold text-navy-900">
              تفاصيل الملخص: الأدلة والأهداف والإجراءات والمؤشرات
            </summary>
            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {(
              [
                ["الأدلة", summary.structured.evidence],
                ["مناطق القلق", summary.structured.areas_of_concern],
                ["أهداف التحسين (30 يومًا)", summary.structured.improvement_goals],
                ["الإجراءات الموصى بها", summary.structured.recommended_actions],
                ["مؤشرات النجاح", summary.structured.success_metrics],
                ["بيانات مفقودة", summary.structured.missing_data],
              ] as [string, string[]][]
            ).map(([title, items]) => (
              <section key={title}>
                <h4 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-navy-900">
                  <ListChecks className="h-4 w-4 text-teal-600" /> {title}
                </h4>
                {items.length ? (
                  <ul className="space-y-2 text-sm leading-relaxed text-[#172033]">
                    {items.map((item) => (
                      <li key={item} className="rounded-xl bg-[#f5f7fb] px-3 py-2 ring-1 ring-[#e5eaf1]">
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[#64748b]">لا عناصر مسجلة.</p>
                )}
              </section>
            ))}
            </div>
          </details>

          <section className="editorial-card p-5">
            <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
              <TrendingDown className="h-5 w-5 text-rose-600" /> كشف التراجع المبكر
            </h3>
            <p className="mb-4 text-xs text-[#64748b]">
              طلاب تراجعت درجتهم من الفترة الأولى إلى الفترة الثانية حتى لو لم يصلوا بعد إلى خطورة عالية.
            </p>
            {summary.early_decline.length ? (
              <ul className="space-y-2">
                {summary.early_decline.map((item) => {
                  const student = byId.get(item.student_id);
                  return (
                    <li
                      key={item.student_id}
                      className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-100 bg-rose-50/60 px-4 py-3"
                    >
                      <span className="font-bold ltr-num">{item.student_id}</span>
                      <span className="text-sm text-[#64748b]">
                        درجة الفترة الأولى {item.G1 ?? "—"} ← درجة الفترة الثانية {item.G2 ?? "—"} (تراجع {item.drop_points} نقطة)
                      </span>
                      <StatusPill tone="rose">خطورة {item.risk_percent.toFixed(1)}%</StatusPill>
                      {student && (
                        <button
                          type="button"
                          onClick={() => onOpenProfile(student)}
                          className="mr-auto rounded-btn bg-navy-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-600"
                        >
                          عرض الملف
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-[#64748b]">
                لا تراجع مسجل بين الفترتين في البيانات الحالية (أو درجة الفترة الثانية غير متاحة في الوضع المبكر).
              </p>
            )}
          </section>
        </>
      )}

      {quality && (
        <section className="editorial-card p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-navy-900">
              <DatabaseZap className="h-5 w-5 text-teal-600" /> مراقب جودة البيانات
            </h3>
            <StatusPill tone="slate">{quality.total_records} سجلًا مفحوصًا</StatusPill>
          </div>
          <ExecutiveTiles
            tiles={[
              { value: String(quality.counts.missing_fields), label: "حقول مفقودة", tone: "cream" },
              { value: String(quality.counts.duplicates), label: "تكرارات", tone: "lavender" },
              { value: String(quality.counts.conflicts), label: "تعارضات", tone: "blue" },
              { value: String(quality.counts.invalid_values), label: "قيم غير صالحة", tone: "mint" },
            ]}
          />
          <p className="mt-4 text-sm leading-relaxed text-[#172033]">{quality.summary_ar}</p>
          {quality.issues.length > 0 && (
            <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto">
              {quality.issues.map((issue, i) => (
                <li
                  key={`${issue.student_id}-${issue.issue}-${i}`}
                  className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm ring-1 ring-amber-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    <span className="font-bold ltr-num">{issue.student_id}</span> — {issue.detail_ar}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!summary && !quality && !error && (
        <div className="editorial-card p-10 text-center text-sm text-[#64748b]">
          «ملخص تنفيذي منظم» لتحليل الدفعة، أو «فحص جودة البيانات» قبل التحليل.
        </div>
      )}
    </div>
  );
}
