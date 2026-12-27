import { useEffect, useState } from "react";
import {
  BookMarked,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Layers,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import type { CourseAlignmentResponse, SourcesManifestResponse } from "../types/api";

const CONCEPTS_AR: Record<string, string> = {
  "Hybrid Cloud": "السحابة الهجينة",
  "PaaS/SaaS": "منصة وبرمجيات سحابية",
  "Cost Efficiency (CAPEX to OPEX)": "كفاءة التكلفة (من نفقات رأسمالية إلى تشغيلية)",
  Scalability: "قابلية التوسع",
  "Cloud Security & Multi-Tenant Isolation": "أمن السحابة وعزل المستأجرين المتعددين",
  "Big Data 3Vs (Volume, Variety, Velocity)": "أبعاد البيانات الضخمة الثلاثة (الحجم والتنوع والسرعة)",
  "Real-Time Risk Detection": "كشف الخطورة لحظيًا",
  "Data Privacy Concerns": "مخاوف خصوصية البيانات",
  "Human vs. Machine Intelligence": "ذكاء الإنسان مقابل ذكاء الآلة",
  "Human-in-the-Loop (HITL)": "الإنسان في الحلقة",
  "Narrow/Weak AI (Rule-Based + Data-Driven)": "ذكاء اصطناعي ضيق (قاعدي ومبني على البيانات)",
  "Limited Memory AI": "ذكاء الذاكرة المحدودة",
  "Theory of Mind Gap (Emotional & Social Context)": "فجوة فهم العقول (السياق العاطفي والاجتماعي)",
  "Generative AI (Report Drafting)": "ذكاء اصطناعي توليدي (صياغة التقارير)",
  "Utility-Based Agents (Asymmetric Risk Thresholds)": "وكلاء قائمون على المنفعة (عتبات خطورة غير متماثلة)",
  "Learning Agents (4 Components: Learning, Performance, Critic, Problem Generator)":
    "وكلاء متعلمون (التعلم والأداء والناقد ومولّد المشكلات)",
  "Learning Agentic AI (Planning + Execution + Learning Units)":
    "ذكاء اصطناعي وكيلي تعلّمي (التخطيط والتنفيذ والتعلّم)",
  "Deliberative & Reflective Agents": "وكلاء تأمليون ومدروسون",
  "Collaborative Multi-Agent Coordination": "تنسيق تعاوني متعدد الوكلاء",
  "Targeted Segmentation vs. Mass Approach": "التقسيم المستهدف مقابل النهج الشامل",
  "Strategic IT Survival & PDPL Compliance": "البقاء الاستراتيجي لتقنية المعلومات والامتثال لحماية البيانات",
  "Social Work + MBA Interdisciplinary Synthesis": "تكامل الخدمة الاجتماعية وإدارة الأعمال",
  "Cloud Cost/Speed/Scalability": "تكلفة السحابة وسرعتها وقابليتها للتوسع",
  "Digital Transformation Value Creation": "خلق القيمة بالتحول الرقمي",
  "Multi-Tenant Isolation & Security": "عزل المستأجرين المتعددين وأمنهم",
  "Learning Agentic AI (Planning, Execution, Learning)": "ذكاء اصطناعي وكيلي تعلّمي (تخطيط وتنفيذ وتعلّم)",
  "B.A. Social Work + MBA Profile": "ملف بكالوريوس الخدمة الاجتماعية وماجستير إدارة الأعمال",
  "CRM-Style Student Retention Pipeline": "مسار احتفاظ بالطلاب بأسلوب إدارة علاقات العملاء",
  "Virtual Isolation & Encryption (PDPL)": "العزل الافتراضي والتشفير (حماية البيانات الشخصية)",
  "3-Unit Learning Agentic AI (Planning / Execution / Learning)":
    "ذكاء اصطناعي وكيلي تعلّمي بثلاث وحدات (تخطيط وتنفيذ وتعلّم)",
  "Reducing Operational Waste & Routine Burden": "تقليل الهدر التشغيلي والعبء الروتيني",
};

function conceptLabelAr(concept: string): string {
  return CONCEPTS_AR[concept] ?? concept;
}

export function AlignmentSourcesPage() {
  const [alignment, setAlignment] = useState<CourseAlignmentResponse | null>(null);
  const [sources, setSources] = useState<SourcesManifestResponse | null>(null);
  const [domainFilter, setDomainFilter] = useState<"all" | "social_work" | "behavioral_psychology">(
    "all"
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([apiClient.getCourseAlignment(), apiClient.getSources()])
      .then(([a, s]) => {
        setAlignment(a);
        setSources(s);
      })
      .catch((err) => {
        setError(
          err instanceof APIClientError
            ? err.messageAr
            : "تعذر تحميل مصفوفة المقرر والمصادر العلمية."
        );
      });
  }, []);

  const filteredSources = (sources?.sources ?? []).filter((s) =>
    domainFilter === "all" ? true : s.domain === domainFilter
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {/* Course Alignment Section */}
      {alignment && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <GraduationCap className="h-6 w-6 text-zinc-900" />
                <h2 className="text-xl font-extrabold text-zinc-900">
                  مصفوفة الربط بمحتوى المقرر — {alignment.course_name}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                أستاذ المقرر: <strong>{alignment.instructor}</strong> | {alignment.institution}
              </p>
              <p className="mt-1 text-xs font-semibold text-emerald-900">
                ملف الباحثة: {alignment.researcher_profile.undergraduate_degree} —{" "}
                {alignment.researcher_profile.domain_synthesis}
              </p>
            </div>
            <span className="rounded-full bg-stone-50 px-3 py-1 text-xs font-bold text-zinc-900 ltr-num">
              {alignment.sources.length} ملفات مقررة موثقة
            </span>
          </div>

          {/* 4-Stage Learning Agentic AI */}
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70/50 p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-zinc-900">
              <Layers className="h-4 w-4 text-emerald-800" />
              دورة الذكاء الاصطناعي الوكيلي التعلّمي (4 مراحل تطبيقية)
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {alignment.learning_agentic_ai_4stage_workflow.map((st) => (
                <div key={st.stage_id} className="rounded-lg border border-emerald-100 bg-white p-3 text-xs">
                  <div className="font-bold text-zinc-950">{st.stage_ar}</div>
                  <p className="mt-1 text-slate-700">{st.project_implementation}</p>
                  <div className="mt-1.5 text-[11px] text-emerald-800">
                    {st.course_refs.join(" • ")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5 Course Files Matrix */}
          <div className="space-y-3">
            {alignment.sources.map((item) => (
              <div
                key={item.course_file}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-zinc-950">
                    {item.title_ar}
                  </div>
                  <code className="rounded bg-zinc-900 px-2 py-0.5 text-[11px] font-bold text-white ltr-num">
                    {item.course_file}
                  </code>
                </div>
                <p className="mt-2 leading-relaxed text-slate-700">{item.how_implemented}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.concepts.map((c) => (
                    <span
                      key={c}
                      className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900 border border-emerald-200/80"
                    >
                      {conceptLabelAr(c)}
                    </span>
                  ))}
                </div>
                <div className="mt-2 text-[11px] text-slate-500 ltr-num">
                  المراجع: {item.slide_or_question_refs.join(" | ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grounded Books Catalog */}
      {sources && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BookMarked className="h-6 w-6 text-emerald-800" />
                <h2 className="text-xl font-extrabold text-zinc-900">
                  كتالوج المراجع العلمية المحققة في الخدمة الاجتماعية وعلم النفس السلوكي
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                إجمالي الكتب المحملة والمفحوصة ببصمة التحقق SHA-256:{" "}
                <strong className="ltr-num">{sources.total_sources}</strong> (الخدمة الاجتماعية:{" "}
                <strong className="ltr-num">{sources.social_work_count}</strong> | علم النفس السلوكي:{" "}
                <strong className="ltr-num">{sources.behavioral_psychology_count}</strong>)
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["all", "الكل"],
                  ["social_work", "الخدمة الاجتماعية"],
                  ["behavioral_psychology", "علم النفس السلوكي"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDomainFilter(key)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    domainFilter === key
                      ? "bg-zinc-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredSources.map((src) => (
              <div
                key={src.source_id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-zinc-900 px-2 py-0.5 font-bold text-white ltr-num">
                      {src.source_id}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        src.domain === "social_work"
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-emerald-50 text-emerald-900"
                      }`}
                    >
                      {src.domain === "social_work" ? "الخدمة الاجتماعية" : "علم النفس السلوكي"}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-extrabold text-zinc-950">{src.title_ar}</h3>
                  <p className="text-[11px] font-semibold text-slate-600 ltr-num">{src.title}</p>
                  <p className="mt-1.5 text-slate-700">
                    المؤلفون: {src.authors.join("، ")} ({src.year}) — {src.publisher}
                  </p>

                  {src.frameworks.map((fw) => (
                    <div key={fw.framework_id} className="mt-2 rounded-lg bg-white p-2.5 border border-slate-200">
                      <div className="font-bold text-emerald-900">{fw.name_ar}</div>
                      <ul className="mt-1 list-disc pr-4 text-[11px] text-slate-600">
                        {fw.key_principles.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="mt-3 border-t border-slate-200 pt-2.5 text-[11px] text-slate-500">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      ملف PDF موثق ({src.page_count} صفحة)
                    </span>
                    <a
                      href={src.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:underline"
                    >
                      الرابط الأصلي
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="mt-1 truncate ltr-num" title={src.local_file}>
                    {src.local_file}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
