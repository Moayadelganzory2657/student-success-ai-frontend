import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  Bot,
  BookOpenText,
  CalendarClock,
  Cpu,
  Database,
  Download,
  EyeOff,
  FileSpreadsheet,
  HandHeart,
  ListChecks,
  RefreshCw,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Table2,
  TriangleAlert,
} from "lucide-react";
import { Accordion, CheckRow, IconBadge, SectionHead, type Tone } from "../components/visual";
import { API_BASE_URL, APIClientError, apiClient, downloadBlobFile, downloadTextFile } from "../api/client";
import { cohortPayloads } from "../lib/cohortPayload";
import { currentMonth } from "../components/SubjectGrades";
import { useInstallPrompt } from "../pwa";
import { StatusPill } from "../components/widgets";
import type {
  AiStatusResponse,
  CohortStudentItem,
  HealthResponse,
  ResearchExportResponse,
  SheetsStatusResponse,
} from "../types/api";
import {
  dataKeyLabelAr,
  errorCategoryLabelAr,
  formatDateTimeAr,
  localizeDataForDisplay,
  modeLabelAr,
  modelLabelAr,
  monthLabelAr,
  summaryValueAr,
} from "../lib/arabic";

/** Settings (sidebar proposal): system status, AI status, sheets status.
 *  Read-only diagnostics; secrets are never shown. */
export function SettingsPage({
  canRunMonthly = true,
  isAdmin = false,
  cohortStudents = [],
}: {
  canRunMonthly?: boolean;
  /** Research export is admin-only. */
  isAdmin?: boolean;
  cohortStudents?: CohortStudentItem[];
}) {
  const [pseudonymize, setPseudonymize] = useState(true);
  const [exportBusy, setExportBusy] = useState<"data" | "dictionary" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportInfo, setExportInfo] = useState<string | null>(null);
  const [lastExport, setLastExport] = useState<{
    pseudonymize: boolean;
    cohortKey: string;
    result: ResearchExportResponse;
  } | null>(null);

  const [manualBusy, setManualBusy] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualInfo, setManualInfo] = useState<string | null>(null);

  const downloadManual = async () => {
    setManualBusy(true);
    setManualError(null);
    setManualInfo(null);
    try {
      const { blob, filename } = await apiClient.downloadUserManual();
      downloadBlobFile(blob, filename);
      setManualInfo(`تم تنزيل دليل المستخدم: ${filename}`);
    } catch (err) {
      setManualError(
        err instanceof APIClientError ? err.messageAr : "تعذر تنزيل دليل المستخدم من الخادم."
      );
    } finally {
      setManualBusy(false);
    }
  };

  const runResearchExport = async (kind: "data" | "dictionary") => {
    if (
      !pseudonymize &&
      !window.confirm(
        "إخفاء الهوية متوقف: سيحتوي الملف على معرّفات الطلاب كما هي. هذا مخصص لاستخدام داخلي موثق فقط، ويُسجَّل في سجل التدقيق. متابعة؟"
      )
    ) {
      return;
    }
    setExportBusy(kind);
    setExportError(null);
    setExportInfo(null);
    try {
      const cached =
        lastExport &&
        lastExport.pseudonymize === pseudonymize &&
        lastExport.cohortKey ===
          cohortStudents.map((st) => st.student_id).join(",")
          ? lastExport.result
          : null;
      const result =
        cached ??
        (await apiClient.exportResearch(cohortPayloads(cohortStudents), pseudonymize));
      if (!cached) {
        setLastExport({
          pseudonymize,
          cohortKey: cohortStudents.map((st) => st.student_id).join(","),
          result,
        });
      }
      if (kind === "data") {
        if (!result.csv) throw new Error("empty-csv");
        // BOM so Excel opens Arabic CSV correctly.
        downloadTextFile(
          `\uFEFF${result.csv}`,
          result.filename || "sanad-research-export.csv",
          "text/csv;charset=utf-8"
        );
      } else {
        if (!result.dictionary_csv) throw new Error("empty-dictionary");
        downloadTextFile(
          `\uFEFF${result.dictionary_csv}`,
          result.dictionary_filename || "sanad-data-dictionary.csv",
          "text/csv;charset=utf-8"
        );
      }
      setExportInfo(
        `تم التنزيل${typeof result.rows === "number" ? ` — ${result.rows} صف` : ""}${
          (result.column_count ?? result.columns?.length) ? ` × ${result.column_count ?? result.columns?.length} عمود` : ""
        }${pseudonymize ? " بمعرّفات مستعارة مجهولة" : " دون إخفاء هوية"}.`
      );
    } catch (err) {
      setExportError(
        err instanceof APIClientError
          ? err.messageAr
          : "تعذر إنشاء ملف التصدير البحثي من الخادم."
      );
    } finally {
      setExportBusy(null);
    }
  };
  const { canInstall, isInstalled, promptInstall } = useInstallPrompt();
  const [runMonth, setRunMonth] = useState(currentMonth());
  const [runOffset, setRunOffset] = useState(0);
  const [runLimit, setRunLimit] = useState(50);
  const [runBusy, setRunBusy] = useState(false);
  const [runSummary, setRunSummary] = useState<Record<string, unknown> | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const runMonthly = async () => {
    if (
      !window.confirm(
        `تشغيل الدورة الشهرية لشهر ${monthLabelAr(runMonth)} (بدءًا من الطالب رقم ${runOffset}، وبحد أقصى ${runLimit} طالبًا)؟ قد يُولّد التقارير الشهرية ويرسلها حسب إعدادات الخادم.`
      )
    ) {
      return;
    }
    setRunBusy(true);
    setRunError(null);
    setRunSummary(null);
    try {
      setRunSummary(await apiClient.monthlyRun(runMonth, runOffset, runLimit));
    } catch (err) {
      setRunError(
        err instanceof APIClientError ? err.messageAr : "تعذر تشغيل الدورة الشهرية من الخادم."
      );
    } finally {
      setRunBusy(false);
    }
  };

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [ai, setAi] = useState<AiStatusResponse | null>(null);
  const [sheets, setSheets] = useState<SheetsStatusResponse | null>(null);

  useEffect(() => {
    apiClient.getHealth().then(setHealth).catch(() => setHealth(null));
    apiClient.getAiStatus().then(setAi).catch(() => setAi(null));
    apiClient.getSheetsStatus().then(setSheets).catch(() => setSheets(null));
  }, []);

  const rows: { icon: typeof Activity; tone: Tone; label: string; value: string; ok: boolean | null }[] = [
    {
      icon: Activity, tone: "teal", label: "خادم النظام",
      value: health ? `متصل · إصدار ${health.version}` : "غير متصل / جارٍ التحقق",
      ok: health ? true : null,
    },
    {
      icon: Cpu, tone: "violet", label: "النماذج",
      value: health
        ? `المبكر: ${modelLabelAr(health.early_model)} · المتأخر: ${modelLabelAr(health.late_model)}`
        : "—",
      ok: health?.models_loaded ?? null,
    },
    {
      icon: Sparkles, tone: "violet", label: "Gemini (نصوص التقارير)",
      value: ai
        ? ai.gemini_key_configured
          ? `المفتاح مضبوط · النموذج ${modelLabelAr(ai.configured_model)}`
          : "المفتاح غير مضبوط — يُستخدم القالب الاحتياطي"
        : "جارٍ التحقق…",
      ok: ai ? ai.gemini_key_configured : null,
    },
    {
      icon: RefreshCw, tone: "mint", label: "آخر نجاح Gemini",
      value: ai?.last_success_at
        ? `${formatDateTimeAr(ai.last_success_at)} (${modelLabelAr(ai.last_success_model)})`
        : "لا نجاح مسجل بعد في هذه الجلسة",
      ok: ai?.last_success_at ? true : null,
    },
    {
      icon: TriangleAlert, tone: "amber", label: "آخر خطأ Gemini",
      value: ai?.last_error_category
        ? `${errorCategoryLabelAr(ai.last_error_category)} على ${modelLabelAr(ai.last_error_model)}`
        : "لا أخطاء مسجلة",
      ok: ai?.last_error_category ? false : true,
    },
    {
      icon: Table2, tone: "navy", label: "جداول بيانات جوجل",
      value: sheets ? `${modeLabelAr(sheets.mode)} — ${sheets.message_ar}` : "جارٍ التحقق…",
      ok: sheets ? sheets.mode === "apps_script" : null,
    },
  ];

  const okCount = rows.filter((r) => r.ok === true).length;
  const inputClass =
    "mt-1 block rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2.5 text-sm font-bold text-navy-900 outline-none focus:border-teal-600 dark:text-white ltr-num";
  const alertClass =
    "mt-4 rounded-btn border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-200";
  const okClass =
    "mt-4 rounded-btn bg-[#e6f7f1] px-4 py-3 text-sm font-bold text-emerald-900 ring-1 ring-emerald-200 dark:text-emerald-200 dark:ring-emerald-400/30";

  return (
    <div className="space-y-5">
      <section className="editorial-card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
          <Settings className="h-6 w-6 text-teal-600" aria-hidden /> الإعدادات
        </h2>
        <p className="mb-4 mt-1 text-sm font-semibold text-[var(--text-secondary)]">
          حالة النظام والذكاء الاصطناعي والمزامنة — للقراءة فقط، بلا مفاتيح أو أسرار ·{" "}
          <span className="ltr-num">{okCount}/{rows.length}</span> فحوص سليمة الآن
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row, i) => (
            <div key={row.label} className="tilt-card anim-rise rounded-[20px] bg-[var(--surface-elevated)] p-4 ring-1 ring-[var(--border-hairline)]"
              style={{ animationDelay: `${i * 60}ms` }}>
              <div className="flex items-start justify-between gap-2">
                <IconBadge icon={<row.icon />} tone={row.tone} />
                <StatusPill tone={row.ok === true ? "mint" : row.ok === false ? "rose" : "amber"}>
                  {row.ok === true ? "سليم" : row.ok === false ? "يحتاج مراجعة" : "جارٍ التحقق"}
                </StatusPill>
              </div>
              <p className="mt-3 text-base font-extrabold leading-snug">{row.label}</p>
              <p className="mt-1 break-words text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">{row.value}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs font-semibold text-[var(--text-secondary)]">
          عنوان الخادم: <span className="ltr-num font-bold">{API_BASE_URL}</span>
        </p>
      </section>

      {canRunMonthly && (
        <section className="editorial-card p-5 sm:p-6">
          <SectionHead icon={<CalendarClock />} title="الدورة الشهرية للتقارير"
            sub="توليد/إرسال تقارير الشهر — قسّم الدفعة الكبيرة بالإزاحة والحد (0 ثم 50 ثم 100)" tone="gold" />
          <div>
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-sm font-bold">
                  الشهر
                  <input
                    type="month"
                    value={runMonth}
                    onChange={(e) => setRunMonth(e.target.value || currentMonth())}
                    aria-label="شهر الدورة الشهرية"
                    className={inputClass}
                  />
                </label>
                <label className="text-sm font-bold">
                  نقطة البدء (ترتيب الطالب)
                  <input
                    type="number"
                    min={0}
                    value={runOffset}
                    onChange={(e) => setRunOffset(Math.max(0, Number(e.target.value) || 0))}
                    aria-label="إزاحة الدورة الشهرية"
                    className={`${inputClass} w-28`}
                  />
                </label>
                <label className="text-sm font-bold">
                  الحد الأقصى لعدد الطلاب
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={runLimit}
                    onChange={(e) =>
                      setRunLimit(Math.min(500, Math.max(1, Number(e.target.value) || 1)))
                    }
                    aria-label="حد الدورة الشهرية"
                    className={`${inputClass} w-28`}
                  />
                </label>
                <button
                  type="button"
                  disabled={runBusy}
                  onClick={() => void runMonthly()}
                  className="btn-primary px-5 py-2.5 text-sm font-extrabold disabled:opacity-60"
                >
                  {runBusy ? "جارٍ التشغيل…" : "تشغيل الدورة الشهرية"}
                </button>
              </div>
              {runError && (
                <div role="alert" className={alertClass}>{runError}</div>
              )}
              {runSummary && (
                <div className="mt-4 rounded-2xl bg-[#e6f7f1] p-4 ring-1 ring-emerald-200 dark:ring-emerald-400/30">
                  <p className="mb-2 text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                    ملخص الدورة الشهرية — {monthLabelAr(runMonth)}
                  </p>
                  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {Object.entries(runSummary)
                      .filter(
                        ([, v]) =>
                          v === null || ["string", "number", "boolean"].includes(typeof v)
                      )
                      .map(([key, value]) => (
                        <div key={key} className="rounded-btn bg-white/80 px-3 py-2 dark:bg-white/5">
                          <dt className="text-[13px] font-bold text-[var(--text-secondary)]">{dataKeyLabelAr(key)}</dt>
                          <dd className="truncate text-sm font-extrabold text-navy-900 dark:text-white">
                            {summaryValueAr(key, value)}
                          </dd>
                        </div>
                      ))}
                  </dl>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-bold text-emerald-800 dark:text-emerald-200">
                      الملخص الكامل من الخادم
                    </summary>
                    <pre
                      dir="ltr"
                      className="mt-1 max-h-56 overflow-auto rounded-btn bg-white p-3 text-left text-[13px] ring-1 ring-emerald-200 dark:bg-[var(--surface-elevated)] dark:ring-emerald-400/30"
                    >
                      {JSON.stringify(localizeDataForDisplay(runSummary), null, 2)}
                    </pre>
                  </details>
                </div>
              )}
          </div>
        </section>
      )}

      <section className="space-y-3" aria-label="عمليات إضافية">
      {isAdmin && (
        <Accordion icon={<Database />} tone="violet"
          title={`التصدير البحثي — إدارة فقط (${cohortStudents.length} طالب، إخفاء الهوية افتراضيًا، ويُسجَّل في التدقيق)`}>
          <label className="mb-4 flex cursor-pointer flex-wrap items-center gap-2.5 rounded-[16px] bg-[var(--surface-elevated)] px-3.5 py-3 text-sm font-bold ring-1 ring-[var(--border-hairline)]">
            <input
              type="checkbox"
              checked={pseudonymize}
              onChange={(e) => setPseudonymize(e.target.checked)}
              className="h-4 w-4 accent-teal-600"
            />
            <EyeOff className="h-4 w-4 text-teal-600 dark:text-teal-300" aria-hidden />
            إخفاء هوية الطلاب (معرّفات مستعارة)
            {!pseudonymize && (
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[13px] font-extrabold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-400/10 dark:text-rose-200 dark:ring-rose-400/30">
                متوقف — بيانات قابلة للتعريف
              </span>
            )}
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={exportBusy !== null}
              onClick={() => void runResearchExport("data")}
              className="btn-primary px-5 py-2.5 text-sm font-extrabold disabled:opacity-60"
            >
              <FileSpreadsheet className="ml-1 inline h-4 w-4" />
              {exportBusy === "data"
                ? "جارٍ إنشاء الملف…"
                : pseudonymize
                  ? "تنزيل بيانات بحثية مجهولة"
                  : "تنزيل البيانات البحثية"}
            </button>
            <button
              type="button"
              disabled={exportBusy !== null}
              onClick={() => void runResearchExport("dictionary")}
              className="rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-5 py-2.5 text-sm font-extrabold text-navy-900 transition hover:border-teal-600 hover:text-teal-700 disabled:opacity-60 dark:text-white dark:hover:text-teal-300"
            >
              <Download className="ml-1 inline h-4 w-4" />
              {exportBusy === "dictionary" ? "جارٍ إنشاء القاموس…" : "تنزيل قاموس البيانات"}
            </button>
          </div>
          {cohortStudents.length === 0 && (
            <p className="mt-3 text-xs font-semibold leading-relaxed text-[var(--text-secondary)]">
              لا دفعة محمّلة؛ سيُطلب التصدير من بيانات الخادم إن توفرت.
            </p>
          )}
          {exportError && (
            <div role="alert" className={alertClass}>{exportError}</div>
          )}
          {exportInfo && (
            <p role="status" className={okClass}>{exportInfo}</p>
          )}
        </Accordion>
      )}

        <Accordion icon={<BookOpenText />} tone="navy" title="دليل المستخدم (PDF لفريق المدرسة)">
          <button
            type="button"
            disabled={manualBusy}
            onClick={() => void downloadManual()}
            className="btn-primary px-5 py-2.5 text-sm font-extrabold disabled:opacity-60"
          >
            <Download className="ml-1 inline h-4 w-4" />
            {manualBusy ? "جارٍ تنزيل الدليل…" : "تنزيل دليل المستخدم (PDF)"}
          </button>
          {manualError && (
            <div role="alert" className={alertClass}>{manualError}</div>
          )}
          {manualInfo && (
            <p role="status" className={okClass}>{manualInfo}</p>
          )}
        </Accordion>

        <Accordion icon={<Smartphone />} tone="gold" title="تثبيت التطبيق على الجهاز">
          {isInstalled ? (
            <StatusPill tone="mint">التطبيق مثبّت على هذا الجهاز</StatusPill>
          ) : canInstall ? (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="btn-primary px-5 py-2.5 text-sm font-extrabold"
            >
              <Download className="ml-1 inline h-4 w-4" /> تثبيت التطبيق
            </button>
          ) : (
            <p className="text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
              زر التثبيت يظهر عندما يدعمه المتصفح — أو من قائمة المتصفح اختر «تثبيت
              التطبيق» / «إضافة إلى الشاشة الرئيسية».
            </p>
          )}
        </Accordion>

        <Accordion icon={<ShieldCheck />} tone="mint" title="الخصوصية والأمان — أربع قواعد">
          <ul className="space-y-2.5">
            <CheckRow icon={<EyeOff />} tone="violet" title="المعرّف المجهول STU-XXXX هو مفتاح الطالب"
              text="الاسم/الفصل/الصورة للعرض التجريبي فقط." />
            <CheckRow icon={<Sparkles />} tone="violet" title="لا أسماء أو صور إلى Gemini"
              text="إحصاءات ومعرّفات مجهولة فقط." />
            <CheckRow icon={<Share2 />} tone="navy" title="تقارير PDF تُشارك بالاسم"
              text="عبر جهات الاتصال، لا برابط عام." />
            <CheckRow icon={<HandHeart />} tone="rose" title="مؤشر الخطورة مساند للقرار التربوي"
              text="الاعتماد النهائي للمرشد والأخصائي." />
          </ul>
        </Accordion>

        <Accordion icon={<Bot />} tone="violet" title="نماذج Gemini الاحتياطية (بالترتيب)">
          <ol className="flex flex-wrap items-center gap-2" aria-label="ترتيب النماذج الاحتياطية">
            {(ai?.fallback_models ?? ["gemini-2.5-flash-lite", "gemini-2.0-flash"]).map((model, i, arr) => (
              <li key={model} className="flex items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--surface-elevated)] px-3.5 py-2 ring-1 ring-[var(--border-hairline)]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-900 text-[11px] font-extrabold text-gold-400 ltr-num">{i + 1}</span>
                  <span className="ltr-num text-sm font-extrabold">{model}</span>
                </span>
                {i < arr.length - 1 && <ArrowLeft className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" aria-hidden />}
              </li>
            ))}
          </ol>
          <p className="mt-4 flex items-start gap-2 text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
            <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" aria-hidden />
            عند تعذر كل النماذج يعمل القالب المحلي لنصوص التقارير.
          </p>
        </Accordion>
      </section>
    </div>
  );
}
