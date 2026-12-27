import { useEffect, useState } from "react";
import { Bot, BookOpenText, CalendarClock, Database, Download, FileSpreadsheet, ServerCog, Settings, ShieldCheck } from "lucide-react";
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

  const rows: { label: string; value: string; ok: boolean | null }[] = [
    {
      label: "خادم النظام",
      value: health ? `متصل · إصدار ${health.version}` : "غير متصل / جارٍ التحقق",
      ok: health ? true : null,
    },
    {
      label: "النماذج",
      value: health
        ? `المبكر: ${modelLabelAr(health.early_model)} · المتأخر: ${modelLabelAr(health.late_model)}`
        : "—",
      ok: health?.models_loaded ?? null,
    },
    {
      label: "Gemini (نصوص التقارير)",
      value: ai
        ? ai.gemini_key_configured
          ? `المفتاح مضبوط · النموذج ${modelLabelAr(ai.configured_model)}`
          : "المفتاح غير مضبوط — يُستخدم القالب الاحتياطي"
        : "جارٍ التحقق…",
      ok: ai ? ai.gemini_key_configured : null,
    },
    {
      label: "آخر نجاح Gemini",
      value: ai?.last_success_at
        ? `${formatDateTimeAr(ai.last_success_at)} (${modelLabelAr(ai.last_success_model)})`
        : "لا نجاح مسجل بعد في هذه الجلسة",
      ok: ai?.last_success_at ? true : null,
    },
    {
      label: "آخر خطأ Gemini",
      value: ai?.last_error_category
        ? `${errorCategoryLabelAr(ai.last_error_category)} على ${modelLabelAr(ai.last_error_model)}`
        : "لا أخطاء مسجلة",
      ok: ai?.last_error_category ? false : true,
    },
    {
      label: "جداول بيانات جوجل",
      value: sheets ? `${modeLabelAr(sheets.mode)} — ${sheets.message_ar}` : "جارٍ التحقق…",
      ok: sheets ? sheets.mode === "apps_script" : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
          <Settings className="h-6 w-6 text-teal-600" /> الإعدادات
        </h2>
        <p className="mt-1 text-sm text-[#64748b]">
          حالة النظام والذكاء الاصطناعي والمزامنة — للقراءة فقط، ولا تُعرض أي مفاتيح أو أسرار.
        </p>
      </div>

      <section className="editorial-card p-5">
        <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-navy-900">
          <ServerCog className="h-5 w-5 text-teal-600" /> حالة النظام
        </h3>
        <dl className="divide-y divide-[#e5eaf1]">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-wrap items-center gap-3 py-3">
              <dt className="w-48 shrink-0 text-sm font-bold text-[#172033]">{row.label}</dt>
              <dd className="min-w-0 flex-1 text-sm text-[#64748b]">{row.value}</dd>
              <StatusPill tone={row.ok === true ? "mint" : row.ok === false ? "rose" : "amber"}>
                {row.ok === true ? "سليم" : row.ok === false ? "يحتاج مراجعة" : "جارٍ التحقق"}
              </StatusPill>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-[#64748b]">
          عنوان الخادم: <span className="ltr-num font-semibold">{API_BASE_URL}</span>
        </p>
      </section>

      {canRunMonthly && (
        <section className="editorial-card p-5">
          <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
            <CalendarClock className="h-5 w-5 text-teal-600" /> الدورة الشهرية للتقارير
          </h3>
          <p className="mb-4 text-sm leading-relaxed text-[#64748b]">
            تشغيل توليد/إرسال تقارير الشهر دفعة واحدة. استخدم الإزاحة والحد لتقسيم
            الدفعة الكبيرة على مرات (مثال: 0 ثم 50 ثم 100).
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-bold text-[#172033]">
              الشهر
              <input
                type="month"
                value={runMonth}
                onChange={(e) => setRunMonth(e.target.value || currentMonth())}
                aria-label="شهر الدورة الشهرية"
                className="mt-1 block rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm font-bold text-navy-900 outline-none focus:border-teal-600 ltr-num"
              />
            </label>
            <label className="text-sm font-bold text-[#172033]">
              نقطة البدء (ترتيب الطالب)
              <input
                type="number"
                min={0}
                value={runOffset}
                onChange={(e) => setRunOffset(Math.max(0, Number(e.target.value) || 0))}
                aria-label="إزاحة الدورة الشهرية"
                className="mt-1 block w-28 rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm font-bold text-navy-900 outline-none focus:border-teal-600 ltr-num"
              />
            </label>
            <label className="text-sm font-bold text-[#172033]">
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
                className="mt-1 block w-28 rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm font-bold text-navy-900 outline-none focus:border-teal-600 ltr-num"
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
            <div
              role="alert"
              className="mt-4 rounded-btn border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            >
              {runError}
            </div>
          )}
          {runSummary && (
            <div className="mt-4 rounded-2xl bg-[#e6f7f1] p-4 ring-1 ring-emerald-200">
              <p className="mb-2 text-sm font-extrabold text-emerald-900">
                ملخص الدورة الشهرية — {monthLabelAr(runMonth)}
              </p>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Object.entries(runSummary)
                  .filter(
                    ([, v]) =>
                      v === null || ["string", "number", "boolean"].includes(typeof v)
                  )
                  .map(([key, value]) => (
                    <div key={key} className="rounded-btn bg-white/80 px-3 py-2">
                      <dt className="text-[11px] font-bold text-[#64748b]">{dataKeyLabelAr(key)}</dt>
                      <dd className="truncate text-sm font-extrabold text-navy-900">
                        {summaryValueAr(key, value)}
                      </dd>
                    </div>
                  ))}
              </dl>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-bold text-emerald-800">
                  الملخص الكامل من الخادم
                </summary>
                <pre
                  dir="ltr"
                  className="mt-1 max-h-56 overflow-auto rounded-btn bg-white p-3 text-left text-[11px] ring-1 ring-emerald-200"
                >
                  {JSON.stringify(localizeDataForDisplay(runSummary), null, 2)}
                </pre>
              </details>
            </div>
          )}
        </section>
      )}

      {isAdmin && (
        <section className="editorial-card p-5" aria-label="التصدير البحثي">
          <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
            <Database className="h-5 w-5 text-teal-600" /> التصدير البحثي (إدارة المدرسة
            فقط)
          </h3>
          <p className="mb-4 text-sm leading-relaxed text-[#64748b]">
            تنزيل بيانات الدفعة الحالية (
            <span className="ltr-num font-bold">{cohortStudents.length}</span> طالب) بصيغة
            جداول (CSV) للتحليل البحثي، مع قاموس بيانات يشرح كل عمود. إخفاء الهوية
            مفعَّل افتراضيًا: تُستبدل معرّفات الطلاب بمعرّفات مستعارة لا تكشف أصحابها،
            وفق نظام حماية البيانات الشخصية. كل تصدير يُسجَّل في سجل التدقيق.
          </p>
          <label className="mb-4 flex cursor-pointer items-center gap-2.5 text-sm font-bold text-[#172033]">
            <input
              type="checkbox"
              checked={pseudonymize}
              onChange={(e) => setPseudonymize(e.target.checked)}
              className="h-4 w-4 accent-teal-600"
            />
            إخفاء هوية الطلاب (معرّفات مستعارة)
            {!pseudonymize && (
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-700 ring-1 ring-rose-200">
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
              className="rounded-btn border border-[#e5eaf1] bg-white px-5 py-2.5 text-sm font-extrabold text-navy-900 transition hover:border-teal-600 hover:text-teal-700 disabled:opacity-60"
            >
              <Download className="ml-1 inline h-4 w-4" />
              {exportBusy === "dictionary" ? "جارٍ إنشاء القاموس…" : "تنزيل قاموس البيانات"}
            </button>
          </div>
          {cohortStudents.length === 0 && (
            <p className="mt-3 text-xs font-semibold leading-relaxed text-[#64748b]">
              لا توجد دفعة محمّلة في هذه الجلسة؛ سيطلب النظام التصدير من بيانات الخادم
              المخزنة إن توفرت.
            </p>
          )}
          {exportError && (
            <div
              role="alert"
              className="mt-4 rounded-btn border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            >
              {exportError}
            </div>
          )}
          {exportInfo && (
            <p
              role="status"
              className="mt-4 rounded-btn bg-[#e6f7f1] px-4 py-3 text-sm font-bold text-emerald-900 ring-1 ring-emerald-200"
            >
              {exportInfo}
            </p>
          )}
        </section>
      )}

      <section className="editorial-card p-5" aria-label="دليل المستخدم">
        <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
          <BookOpenText className="h-5 w-5 text-teal-600" /> دليل المستخدم
        </h3>
        <p className="mb-4 text-sm leading-relaxed text-[#64748b]">
          دليل تشغيل النظام لفريق المدرسة بصيغة PDF: الأدوار والصلاحيات، إدخال
          البيانات ومزامنتها، قراءة مؤشر الخطورة وخطط التحسين، التقارير الشهرية،
          وأقسام الجودة والبحث. التنزيل متاح لحسابات فريق المدرسة المسجلة.
        </p>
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
          <div
            role="alert"
            className="mt-4 rounded-btn border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
          >
            {manualError}
          </div>
        )}
        {manualInfo && (
          <p
            role="status"
            className="mt-4 rounded-btn bg-[#e6f7f1] px-4 py-3 text-sm font-bold text-emerald-900 ring-1 ring-emerald-200"
          >
            {manualInfo}
          </p>
        )}
      </section>

      <section className="editorial-card p-5">
        <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
          <Download className="h-5 w-5 text-teal-600" /> تثبيت التطبيق على الجهاز
        </h3>
        <p className="mb-4 text-sm leading-relaxed text-[#64748b]">
          ثبّت النظام على هاتفك أو جهازك لفتحه كتطبيق مستقل. لا تُحفظ بيانات الطلاب
          أو جلسة الدخول في ذاكرة التطبيق دون اتصال.
        </p>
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
          <p className="text-sm text-[#64748b]">
            زر التثبيت يظهر عندما يدعمه المتصفح — أو من قائمة المتصفح اختر «تثبيت
            التطبيق» / «إضافة إلى الشاشة الرئيسية».
          </p>
        )}
      </section>

      <section className="editorial-card p-5">
        <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-navy-900">
          <ShieldCheck className="h-5 w-5 text-emerald-600" /> الخصوصية والأمان
        </h3>
        <ul className="space-y-2 text-sm leading-relaxed text-[#64748b]">
          <li>المعرّف المجهول STU-XXXX هو مفتاح الطالب؛ الاسم/الفصل/الصورة للعرض التجريبي فقط.</li>
          <li>لا تُرسل أسماء أو صور الطلاب إلى Gemini — إحصاءات ومعرّفات مجهولة فقط.</li>
          <li>تقارير PDF تُشارك بالاسم عبر جهات الاتصال، لا برابط عام.</li>
          <li>مؤشر الخطورة مساند للقرار التربوي؛ الاعتماد النهائي للمرشد والأخصائي.</li>
        </ul>
      </section>

      <section className="editorial-card p-5">
        <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-navy-900">
          <Bot className="h-5 w-5 text-ai-500" /> نماذج احتياطية
        </h3>
        <p className="text-sm text-[#64748b]">
          عند تعذر النموذج الأساسي يجرّب النظام تلقائيًا:{" "}
          <span className="ltr-num font-semibold">
            {(ai?.fallback_models ?? ["gemini-2.5-flash-lite", "gemini-2.0-flash"]).join(" ← ")}
          </span>
        </p>
      </section>
    </div>
  );
}
