import { useEffect, useState } from "react";
import { Bot, CalendarClock, Download, ServerCog, Settings, ShieldCheck } from "lucide-react";
import { API_BASE_URL, APIClientError, apiClient } from "../api/client";
import { currentMonth } from "../components/SubjectGrades";
import { useInstallPrompt } from "../pwa";
import { StatusPill } from "../components/widgets";
import type { AiStatusResponse, HealthResponse, SheetsStatusResponse } from "../types/api";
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
export function SettingsPage({ canRunMonthly = true }: { canRunMonthly?: boolean }) {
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
