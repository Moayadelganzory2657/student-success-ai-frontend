import { useEffect, useMemo, useState } from "react";
import {
  BarChart3, Bot, CalendarDays, ChevronDown, ClipboardCheck, Download,
  ExternalLink, FileText, Folder, FolderOpen, GraduationCap, KeyRound,
  Layers, Lock, Printer, Search, ShieldCheck, Sparkles, User, Users,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { APIClientError, apiClient, downloadTextFile } from "../api/client";
import { ExecutiveTiles, averagePct } from "../components/widgets";
import { Accordion, SectionHead, StatTile } from "../components/visual";
import type {
  AIProviderType, AudienceType, CohortStudentItem, HorizonType, LanguageType,
  ReportGenerationResponse, ReportLibraryItem, ReportLibraryResponse,
  SinglePredictionResponse,
} from "../types/api";
import { fallbackReasonAr, isRiskLevel, modeLabelAr, modelLabelAr, providerLabelAr } from "../lib/arabic";

const INPUT = "w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none disabled:opacity-50";
const LABEL = "mb-1 block text-xs font-bold text-[var(--text-secondary)]";
const DRIVE_FOLDER = "https://drive.google.com/drive/folders/1R-9w3_QyLf9kbcHeP-tNY9dwNQdlPhFR";

interface ReportsPageProps {
  activeHorizon: HorizonType;
  activePrediction: SinglePredictionResponse | null;
  activeRawPayload: Record<string, unknown> | null;
  cohortStudents: CohortStudentItem[];
  canWrite?: boolean;
}

const DEFAULT_MODELS: Record<AIProviderType, string> = {
  local_fallback: "deterministic-grounded-v1", openai: "gpt-4o-mini",
  gemini: "gemini-2.5-flash", anthropic: "claude-3-5-haiku-latest",
  openai_compatible: "gpt-4o-mini",
};

type GroupBy = "month" | "class" | "student";
const MONTHS_AR = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
function monthLabel(m: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(m || "");
  return match ? `${MONTHS_AR[Number(match[2]) - 1]} ${match[1]}` : (m || "بدون شهر");
}
function riskChip(item: ReportLibraryItem) {
  const high = isRiskLevel(item.risk_level, "High");
  const med = isRiskLevel(item.risk_level, "Medium");
  const cls = high
    ? "bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
    : med
      ? "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
      : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200";
  const label = item.risk_level_ar || (high ? "خطورة عالية" : med ? "خطورة متوسطة" : "خطورة منخفضة");
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      {label}{item.risk_percent !== null ? ` · ${Math.round(item.risk_percent)}%` : ""}
    </span>
  );
}

export function ReportsPage({ activeHorizon, activePrediction, activeRawPayload, cohortStudents, canWrite = true }: ReportsPageProps) {
  const customCohort = cohortStudents.filter((s) => s.source_origin !== "sample");

  /* ---- Library (folders of PDF reports) ---- */
  const [library, setLibrary] = useState<ReportLibraryResponse | null>(null);
  const [libLoading, setLibLoading] = useState(true);
  const [libError, setLibError] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<GroupBy>("month");
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<"all" | "High" | "Medium" | "Low">("all");
  const [pdfOnly, setPdfOnly] = useState(false);
  const [openFolder, setOpenFolder] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    apiClient.getReportsLibrary()
      .then((res) => { if (alive) setLibrary(res); })
      .catch((err) => { if (alive) setLibError(err instanceof APIClientError ? err.messageAr : "تعذّر تحميل مكتبة التقارير."); })
      .finally(() => { if (alive) setLibLoading(false); });
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    const items = library?.items ?? [];
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (pdfOnly && !it.pdf_url) return false;
      if (riskFilter !== "all" && !isRiskLevel(it.risk_level, riskFilter)) return false;
      if (!q) return true;
      return [it.student_name, it.student_id, it.class_name, it.month, it.pdf_name]
        .join(" ").toLowerCase().includes(q);
    });
  }, [library, query, riskFilter, pdfOnly]);

  const folders = useMemo(() => {
    const map = new Map<string, { key: string; title: string; sub: string; items: ReportLibraryItem[] }>();
    for (const it of filtered) {
      const key = groupBy === "month" ? it.month : groupBy === "class" ? (it.class_name || "بدون فصل") : it.student_id;
      const title = groupBy === "month" ? monthLabel(it.month)
        : groupBy === "class" ? (it.class_name || "بدون فصل")
        : (it.student_name || it.student_id);
      const sub = groupBy === "student" ? `${it.student_id}${it.class_name ? ` · ${it.class_name}` : ""}` : "";
      if (!map.has(key)) map.set(key, { key, title, sub, items: [] });
      map.get(key)!.items.push(it);
    }
    const list = [...map.values()];
    list.sort((a, b) => groupBy === "month" ? b.key.localeCompare(a.key) : a.title.localeCompare(b.title, "ar"));
    for (const f of list) f.items.sort((a, b) => b.month.localeCompare(a.month) || a.student_name.localeCompare(b.student_name, "ar"));
    return list;
  }, [filtered, groupBy]);

  useEffect(() => { setOpenFolder(folders[0]?.key ?? null); }, [groupBy]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = library?.summary;

  /* ---- Generate studio ---- */
  const [audience, setAudience] = useState<AudienceType>("management");
  const [language, setLanguage] = useState<LanguageType>("ar");
  const [targetScope, setTargetScope] = useState<"auto" | "active_student" | "lifted_cohort" | "sample">("auto");
  const [provider, setProvider] = useState<AIProviderType>("local_fallback");
  const [apiKey, setApiKey] = useState("");
  const [modelName, setModelName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [allowFallback, setAllowFallback] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ReportGenerationResponse | null>(null);
  const [quality, setQuality] = useState<import("../types/api").DataQualityResponse | null>(null);
  const [qualityLoading, setQualityLoading] = useState(false);

  const resolvedScope = targetScope !== "auto" ? targetScope
    : audience === "student_plan" && activePrediction ? "active_student"
    : customCohort.length > 0 ? "lifted_cohort"
    : activePrediction ? "active_student" : "sample";

  const handleGenerate = async (forceLocal = false) => {
    setLoading(true); setError(null);
    const chosenProvider: AIProviderType = forceLocal ? "local_fallback" : provider;
    try {
      const reqPayload: Parameters<typeof apiClient.generateReport>[0] = {
        audience, language, horizon: activeHorizon,
        ai_config: {
          provider: chosenProvider, api_key: forceLocal ? "" : apiKey.trim(),
          model: modelName.trim() || DEFAULT_MODELS[chosenProvider],
          base_url: baseUrl.trim(), allow_fallback: allowFallback,
        },
      };
      if (resolvedScope === "active_student" && activePrediction) {
        reqPayload.student_payload = activeRawPayload ?? { student_id: activePrediction.student_id };
      } else if (resolvedScope === "lifted_cohort" && customCohort.length > 0) {
        reqPayload.students = customCohort.map((st) => ({
          ...(st.raw_payload ?? {}), student_id: st.student_id, subject: st.subject, G1: st.G1,
          ...(activeHorizon === "late" && st.G2 !== null ? { G2: st.G2 } : {}),
          absences: st.absences, failures: st.failures, studytime: st.studytime,
          risk_probability: st.risk_probability, risk_percent: st.risk_percent, risk_level: st.risk_level,
        }));
      }
      setReport(await apiClient.generateReport(reqPayload));
    } catch (err) {
      setError(err instanceof APIClientError ? err.messageAr : "حدث خطأ أثناء توليد التقرير.");
    } finally { setLoading(false); }
  };

  const high = customCohort.filter((s) => isRiskLevel(s.risk_level, "High")).length;
  const med = customCohort.filter((s) => isRiskLevel(s.risk_level, "Medium")).length;
  const low = customCohort.filter((s) => isRiskLevel(s.risk_level, "Low")).length;
  const total = Math.max(customCohort.length, 1);

  return (
    <div className="space-y-6" data-tour="reports">
      {/* Hero */}
      <section className="editorial-card report-rise overflow-hidden p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-[240px] flex-1">
            <SectionHead icon={<FolderOpen />} tone="teal" title="مكتبة التقارير"
              sub="فولدرات منظمة بالشهر والفصل والطالب — اضغط أي تقرير PDF يفتح من Drive" />
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={library?.drive_folder_url || DRIVE_FOLDER} target="_blank" rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-navy-900 px-5 text-sm font-bold text-white transition hover:bg-emerald-900">
                <FolderOpen className="h-4 w-4" /> فولدر تقارير الطلاب في Drive
                <ExternalLink className="h-3.5 w-3.5 opacity-70" />
              </a>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" /> يفتح فقط لمن له صلاحية
              </span>
            </div>
          </div>
          <div className="report-hero-3d relative mx-auto h-28 w-36 shrink-0" aria-hidden>
            <div className="absolute inset-x-2 bottom-0 h-20 rounded-2xl bg-gradient-to-bl from-teal-500 via-[#2867C7] to-[#102B55] shadow-2xl" />
            <div className="absolute inset-x-5 bottom-8 h-16 rotate-[-4deg] rounded-xl bg-white/95 shadow-lg dark:bg-slate-100" />
            <div className="absolute inset-x-8 bottom-12 h-14 rotate-[3deg] rounded-xl bg-[#F3B544] shadow-lg" />
            <FileText className="absolute bottom-14 left-1/2 h-8 w-8 -translate-x-1/2 text-[#102B55]" />
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatTile value={libLoading ? "…" : String(summary?.total ?? 0)} label="تقرير شهري" tone="navy" />
          <StatTile value={libLoading ? "…" : String(summary?.with_pdf ?? 0)} label="ملف PDF في Drive" tone="teal" />
          <StatTile value={libLoading ? "…" : String(summary?.months ?? 0)} label="شهر" tone="gold" />
          <StatTile value={libLoading ? "…" : String(summary?.students ?? 0)} label="طالب له تقارير" tone="violet" />
        </div>
      </section>

      {/* Executive visual summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="editorial-card p-5">
          <SectionHead icon={<BarChart3 />} tone="navy" title="الملخص التنفيذي للدفعة" />
          <ExecutiveTiles tiles={[
            { value: customCohort.length ? `${Math.round(customCohort.reduce((a, s) => a + (averagePct(s) ?? 0), 0) / customCohort.length)}%` : "—", label: "متوسط المعدل العام", tone: "blue" },
            { value: String(low), label: "خطورة منخفضة", tone: "mint" },
            { value: String(high), label: "خطورة عالية", tone: "cream" },
            { value: String(customCohort.length), label: "طالب في الدفعة", tone: "lavender" },
          ]} />
          <div className="mt-4 space-y-2" aria-label="توزيع الخطورة">
            {[
              { label: "عالية", n: high, cls: "bg-rose-500" },
              { label: "متوسطة", n: med, cls: "bg-amber-500" },
              { label: "منخفضة", n: low, cls: "bg-emerald-500" },
            ].map((r) => (
              <div key={r.label} className="flex items-center gap-3 text-xs font-bold">
                <span className="w-14 shrink-0">{r.label}</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                  <div className={`h-full rounded-full ${r.cls} transition-all duration-700`} style={{ width: `${(r.n / total) * 100}%` }} />
                </div>
                <span className="w-16 shrink-0 text-[var(--text-secondary)]">{r.n} · {Math.round((r.n / total) * 100)}%</span>
              </div>
            ))}
          </div>
        </section>
        <section className="editorial-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <SectionHead icon={<ClipboardCheck />} tone="amber" title="جودة البيانات" />
            <button type="button" disabled={qualityLoading}
              onClick={async () => {
                setQualityLoading(true);
                try { setQuality(await apiClient.dataQuality(activeHorizon)); }
                catch { setQuality(null); } finally { setQualityLoading(false); }
              }}
              className="min-h-[44px] rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 text-xs font-bold hover:border-teal-600 disabled:opacity-60">
              {qualityLoading ? "جارٍ الفحص…" : "فحص السجلات"}
            </button>
          </div>
          {quality ? (
            <>
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <StatTile value={String(quality.counts.missing_fields)} label="حقول مفقودة" tone="amber" />
                <StatTile value={String(quality.counts.duplicates)} label="تكرار" tone="violet" />
                <StatTile value={String(quality.counts.conflicts)} label="تعارض" tone="rose" />
                <StatTile value={String(quality.counts.invalid_values)} label="قيم غير صالحة" tone="navy" />
              </div>
              <p className="mt-3 text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">{quality.summary_ar}</p>
            </>
          ) : (
            <p className="text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">مفقود ومكرر ومتعارض — يُفحص قبل التحليل.</p>
          )}
        </section>
      </div>

      {/* Folders */}
      <section className="editorial-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHead icon={<Layers />} tone="violet" title="فولدرات التقارير"
            sub={libLoading ? "جارٍ التحميل…" : `${filtered.length} تقرير في ${folders.length} فولدر`} />
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="تجميع حسب">
            {([
              { id: "month", label: "الشهر", icon: <CalendarDays className="h-4 w-4" /> },
              { id: "class", label: "الفصل", icon: <Users className="h-4 w-4" /> },
              { id: "student", label: "الطالب", icon: <User className="h-4 w-4" /> },
            ] as const).map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={groupBy === t.id}
                onClick={() => setGroupBy(t.id)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${groupBy === t.id ? "bg-navy-900 text-white shadow" : "border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-teal-600"}`}>
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم الطالب أو المعرّف أو الفصل أو الشهر…"
              className={`${INPUT} pr-10`} aria-label="بحث في التقارير" />
          </label>
          <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value as typeof riskFilter)}
            className="min-h-[44px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-sm font-bold" aria-label="تصفية الخطورة">
            <option value="all">كل الخطورة</option>
            <option value="High">عالية</option>
            <option value="Medium">متوسطة</option>
            <option value="Low">منخفضة</option>
          </select>
          <label className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-sm font-bold">
            <input type="checkbox" checked={pdfOnly} onChange={(e) => setPdfOnly(e.target.checked)} className="h-4 w-4 accent-teal-600" />
            PDF فقط
          </label>
        </div>

        {libError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{libError}</div>
        )}
        {!libLoading && !libError && folders.length === 0 && (
          <p className="mt-6 rounded-xl border border-dashed border-[var(--border-hairline)] p-6 text-center text-sm font-semibold text-[var(--text-secondary)]">
            لا تقارير مطابقة — غيّر البحث أو التصفية، أو ولّد التقارير الشهرية أولًا.
          </p>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {folders.map((folder, idx) => {
            const open = openFolder === folder.key;
            const pdfCount = folder.items.filter((i) => i.pdf_url).length;
            const highCount = folder.items.filter((i) => isRiskLevel(i.risk_level, "High")).length;
            return (
              <article key={folder.key} className="report-folder report-rise" style={{ animationDelay: `${Math.min(idx, 8) * 60}ms` }}>
                <div className="report-folder-inner editorial-card overflow-hidden">
                  <button type="button" onClick={() => setOpenFolder(open ? null : folder.key)}
                    aria-expanded={open} className="block w-full p-4 text-right">
                    <div className="report-folder-lid mb-3 flex items-center gap-3">
                      <span className="relative grid h-14 w-16 shrink-0 place-items-center rounded-xl bg-gradient-to-bl from-[#F3B544] to-amber-600 text-white shadow-lg">
                        {open ? <FolderOpen className="h-7 w-7" /> : <Folder className="h-7 w-7" />}
                        <span className="absolute -left-1.5 -top-1.5 rounded-full bg-navy-900 px-2 py-0.5 text-[11px] font-extrabold text-white">{folder.items.length}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-extrabold">{folder.title}</span>
                        {folder.sub && <span className="block truncate text-xs font-semibold text-[var(--text-secondary)]">{folder.sub}</span>}
                        <span className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                          <span className="rounded-full bg-[var(--surface-elevated)] px-2 py-0.5">{pdfCount} PDF</span>
                          {highCount > 0 && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200">{highCount} خطورة عالية</span>}
                        </span>
                      </span>
                      <ChevronDown className={`h-5 w-5 shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
                    </div>
                  </button>
                  {open && (
                    <ul className="space-y-2 border-t border-[var(--border-hairline)] p-3">
                      {folder.items.map((it) => (
                        <li key={`${it.student_id}-${it.month}`}>
                          {it.pdf_url ? (
                            <a href={it.pdf_url} target="_blank" rel="noreferrer"
                              className="report-file-row flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3 hover:border-teal-600">
                              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-200">
                                <FileText className="h-5 w-5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-extrabold">{it.pdf_name}</span>
                                <span className="block truncate text-xs font-semibold text-[var(--text-secondary)]">
                                  {it.student_name || it.student_id} · {monthLabel(it.month)}{it.class_name ? ` · ${it.class_name}` : ""} · يفتح من Drive
                                </span>
                              </span>
                              {riskChip(it)}
                              <ExternalLink className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                            </a>
                          ) : (
                            <div className="report-file-row flex items-center gap-3 rounded-xl border border-dashed border-[var(--border-hairline)] p-3 opacity-80">
                              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
                                <FileText className="h-5 w-5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-extrabold">{it.pdf_name}</span>
                                <span className="block truncate text-xs font-semibold text-[var(--text-secondary)]">
                                  {it.student_name || it.student_id} · {monthLabel(it.month)} · PDF لم يُولّد بعد
                                </span>
                              </span>
                              {riskChip(it)}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Generate studio — collapsed, secondary */}
      <section className="editorial-card p-5 sm:p-6">
        <Accordion icon={<Sparkles />} tone="violet" title="توليد تقرير جديد">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className={LABEL}>الجمهور</label>
              <select value={audience} onChange={(e) => setAudience(e.target.value as AudienceType)} className={INPUT}>
                <option value="management">إداري تنفيذي — الإدارة</option>
                <option value="specialist">تخصصي — مرشد/أخصائي</option>
                <option value="student_plan">خطة تحسين فردية</option>
              </select>
            </div>
            <div>
              <label className={LABEL}>لغة التقرير</label>
              <select value={language} onChange={(e) => setLanguage(e.target.value as LanguageType)} className={INPUT}>
                <option value="ar">العربية (RTL)</option>
                <option value="bilingual">ثنائي اللغة</option>
              </select>
            </div>
            <div>
              <label className={LABEL}>نطاق البيانات</label>
              <select value={targetScope} onChange={(e) => setTargetScope(e.target.value as typeof targetScope)} className={INPUT}>
                <option value="auto">تلقائي (الحالي: {resolvedScope === "active_student" ? `الطالب ${activePrediction?.student_id}` : resolvedScope === "lifted_cohort" ? `الدفعة النشطة (${customCohort.length})` : "العينة المرجعية"})</option>
                {activePrediction && <option value="active_student">الطالب النشط فقط ({activePrediction.student_id})</option>}
                {customCohort.length > 0 && <option value="lifted_cohort">الدفعة النشطة ({customCohort.length} طالب)</option>}
                <option value="sample">العينة المرجعية (1044 سجلًا)</option>
              </select>
            </div>
          </div>
          <div className="mt-4">
            <Accordion icon={<KeyRound />} tone="gold" title={`مزوّد الذكاء الاصطناعي (اختياري) — ${providerLabelAr(provider)}`}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div>
                  <label className={LABEL}>المزوّد</label>
                  <select value={provider} onChange={(e) => setProvider(e.target.value as AIProviderType)} className={INPUT}>
                    <option value="local_fallback">محلي ذكي (بلا مفتاح)</option>
                    <option value="openai">OpenAI (GPT)</option>
                    <option value="gemini">Google Gemini</option>
                    <option value="anthropic">Anthropic Claude</option>
                    <option value="openai_compatible">متوافق مع OpenAI</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL}>مفتاح الربط (في الذاكرة فقط)</label>
                  <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)}
                    disabled={provider === "local_fallback"}
                    placeholder={provider === "local_fallback" ? "غير مطلوب محلياً" : "sk-... / AIza..."}
                    className={`${INPUT} ltr-num`} />
                </div>
                <div>
                  <label className={LABEL}>النموذج (اختياري)</label>
                  <input type="text" value={modelName} onChange={(e) => setModelName(e.target.value)}
                    placeholder={DEFAULT_MODELS[provider]} className={`${INPUT} ltr-num`} />
                </div>
                <div>
                  <label className={LABEL}>عنوان الأساس</label>
                  <input type="text" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)}
                    disabled={provider !== "openai_compatible"} placeholder="https://api.openai.com/v1"
                    className={`${INPUT} ltr-num`} />
                </div>
              </div>
              <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                <input type="checkbox" checked={allowFallback} onChange={(e) => setAllowFallback(e.target.checked)} className="h-4 w-4 accent-teal-600" />
                تحويل تلقائي للبديل المحلي عند تعذر الاتصال أو خلو المفتاح
              </label>
            </Accordion>
          </div>
          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</div>
          )}
          {canWrite ? (
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" disabled={loading} onClick={() => handleGenerate(false)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white shadow transition hover:bg-emerald-900 disabled:opacity-60">
                <Sparkles className="h-4 w-4" /> {loading ? "جارٍ الإعداد…" : "توليد التقرير"}
              </button>
              <button type="button" disabled={loading} onClick={() => handleGenerate(true)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-5 text-sm font-bold transition hover:border-teal-600 disabled:opacity-60">
                <Bot className="h-4 w-4" /> توليد محلي فوري
              </button>
            </div>
          ) : (
            <p className="mt-4 flex items-center gap-2 rounded-btn border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
              <Lock className="h-4 w-4 shrink-0" aria-hidden /> قراءة فقط — التوليد للإدارة والمعلمين.
            </p>
          )}
        </Accordion>
      </section>

      {/* Generated report — visual head, text collapsed */}
      {report && (
        <section className="editorial-card report-rise p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <GraduationCap className="h-5 w-5 text-teal-700 dark:text-teal-200" aria-hidden />
              <span className="text-base font-extrabold">التقرير المولّد</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                {modeLabelAr(report.generation_mode)} | {providerLabelAr(report.provider_used)} ({modelLabelAr(report.model_used)})
              </span>
              {report.pdpl_sanitized && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                  <ShieldCheck className="h-3.5 w-3.5" /> منقّى (حماية البيانات)
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => window.print()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 text-xs font-bold transition hover:border-teal-600">
                <Printer className="h-4 w-4" /> طباعة / حفظ PDF
              </button>
              <button type="button"
                onClick={() => downloadTextFile(report.report_markdown, `sanad_${audience}_${activeHorizon}.md`)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-navy-900 px-5 text-xs font-bold text-white transition hover:bg-emerald-900">
                <Download className="h-4 w-4" /> تنزيل .md
              </button>
            </div>
          </div>
          {report.fallback_reason && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              تحويل للبديل المحلي: {fallbackReasonAr(report.fallback_reason)}
            </div>
          )}
          <div className="mt-4">
            <Accordion icon={<FileText />} tone="teal" title="نص التقرير الكامل">
              <article className="space-y-3 text-sm leading-8">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                  h1: (p) => <h1 className="border-b border-[var(--border-hairline)] pb-2 text-xl font-extrabold" {...p} />,
                  h2: (p) => <h2 className="mt-5 text-lg font-extrabold" {...p} />,
                  h3: (p) => <h3 className="mt-3 text-base font-extrabold text-emerald-800 dark:text-emerald-200" {...p} />,
                  p: (p) => <p className="leading-8 text-[var(--text-secondary)]" {...p} />,
                  ul: (p) => <ul className="list-disc space-y-1.5 pr-6 text-[var(--text-secondary)]" {...p} />,
                  ol: (p) => <ol className="list-decimal space-y-1.5 pr-6 text-[var(--text-secondary)]" {...p} />,
                  table: (p) => <div className="my-3 overflow-x-auto rounded-xl border border-[var(--border-hairline)]"><table className="w-full border-collapse text-right text-xs" {...p} /></div>,
                  thead: (p) => <thead className="bg-[var(--surface-elevated)]" {...p} />,
                  th: (p) => <th className="border-b border-[var(--border-hairline)] px-3 py-2 font-bold" {...p} />,
                  td: (p) => <td className="border-b border-[var(--border-hairline)] px-3 py-2 text-[var(--text-secondary)]" {...p} />,
                  strong: (p) => <strong className="font-extrabold" {...p} />,
                }}>{report.report_markdown}</ReactMarkdown>
              </article>
            </Accordion>
          </div>
        </section>
      )}
    </div>
  );
}
