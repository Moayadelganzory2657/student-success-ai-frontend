import { useEffect, useState } from "react";
import { Bot, ServerCog, Settings, ShieldCheck } from "lucide-react";
import { API_BASE_URL, apiClient } from "../api/client";
import { StatusPill } from "../components/widgets";
import type { AiStatusResponse, HealthResponse, SheetsStatusResponse } from "../types/api";

/** Settings (sidebar proposal): system status, AI status, sheets status.
 *  Read-only diagnostics; secrets are never shown. */
export function SettingsPage() {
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
      label: "خادم API",
      value: health ? `متصل · إصدار ${health.version}` : "غير متصل / جارٍ التحقق",
      ok: health ? true : null,
    },
    {
      label: "النماذج",
      value: health
        ? `مبكر: ${health.early_model} · متأخر: ${health.late_model}`
        : "—",
      ok: health?.models_loaded ?? null,
    },
    {
      label: "Gemini (نصوص التقارير)",
      value: ai
        ? ai.gemini_key_configured
          ? `المفتاح مضبوط · النموذج ${ai.configured_model}`
          : "المفتاح غير مضبوط — يُستخدم القالب الاحتياطي"
        : "جارٍ التحقق…",
      ok: ai ? ai.gemini_key_configured : null,
    },
    {
      label: "آخر نجاح Gemini",
      value: ai?.last_success_at
        ? `${ai.last_success_at.slice(0, 16).replace("T", " ")} (${ai.last_success_model ?? ""})`
        : "لا نجاح مسجل بعد في هذه الجلسة",
      ok: ai?.last_success_at ? true : null,
    },
    {
      label: "آخر خطأ Gemini",
      value: ai?.last_error_category
        ? `${ai.last_error_category} على ${ai.last_error_model ?? ""}`
        : "لا أخطاء مسجلة",
      ok: ai?.last_error_category ? false : true,
    },
    {
      label: "Google Sheets",
      value: sheets ? `${sheets.mode} — ${sheets.message_ar}` : "جارٍ التحقق…",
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
          عنوان API: <span className="ltr-num font-semibold">{API_BASE_URL}</span>
        </p>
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
