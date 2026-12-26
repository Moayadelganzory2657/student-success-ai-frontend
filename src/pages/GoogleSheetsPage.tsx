import { useState } from "react";
import {
  CheckCircle2,
  CloudUpload,
  Download,
  FileSpreadsheet,
  RefreshCw,
  CalendarPlus,
  Mail,
  Sheet,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import {
  APIClientError,
  apiClient,
  downloadBase64File,
} from "../api/client";
import type {
  BatchPredictionResponse,
  CohortStudentItem,
  HorizonType,
  SheetsExportResponse,
  SheetsImportResponse,
  ClassSummaryResponse,
  SheetsStatusResponse,
  StudentPdfBatchResponse,
} from "../types/api";

interface GoogleSheetsPageProps {
  activeHorizon: HorizonType;
  cohortStudents: CohortStudentItem[];
  onImportedAndScored: (res: BatchPredictionResponse, origin: "google_sheets") => void;
}

export function GoogleSheetsPage({
  activeHorizon,
  cohortStudents,
  onImportedAndScored,
}: GoogleSheetsPageProps) {
  const customCohort = cohortStudents.filter((s) => s.source_origin !== "sample");

  const [sheetId, setSheetId] = useState("1YaiJkLeg4pSjKQZGRoCslhky-aAjHqybU38O2kSeFL8");
  const [importWorksheet, setImportWorksheet] = useState("Students");
  const [exportWorksheet, setExportWorksheet] = useState("AI_Intervention_Sync");
  // Kept strictly in memory — never saved to disk or localStorage
  const [credentialsJsonText, setCredentialsJsonText] = useState("");
  const [fallbackFile, setFallbackFile] = useState<File | null>(null);

  const [status, setStatus] = useState<SheetsStatusResponse | null>(null);
  const [importRes, setImportRes] = useState<SheetsImportResponse | null>(null);
  const [exportRes, setExportRes] = useState<SheetsExportResponse | null>(null);
  const [pdfRes, setPdfRes] = useState<StudentPdfBatchResponse | null>(null);
  const [testMode, setTestMode] = useState(true);
  const [testEmails, setTestEmails] = useState(
    "moayadelganzory@gmail.com, moayadelganzory2@gmail.com, moayadelganzory100@gmail.com"
  );
  const [opsMessage, setOpsMessage] = useState<string | null>(null);
  const [summary, setSummary] = useState<ClassSummaryResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoadJsonFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      setCredentialsJsonText(text);
      setError(null);
    } catch {
      setError("تعذر قراءة ملف Service Account JSON.");
    }
  };

  const checkStatus = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiClient.getSheetsStatus(sheetId);
      setStatus(res);
    } catch (err) {
      setError(err instanceof APIClientError ? err.messageAr : "تعذر فحص حالة Google Sheets.");
    } finally {
      setBusy(false);
    }
  };

  const runImport = async (useFallbackUpload = false) => {
    setBusy(true);
    setError(null);
    try {
      let res: SheetsImportResponse;
      if (useFallbackUpload) {
        if (!fallbackFile) {
          setError("اختر ملف CSV أو Excel (.xlsx) أولاً للاستيراد المحلي.");
          setBusy(false);
          return;
        }
        res = await apiClient.importSheetsFallbackFile(
          fallbackFile,
          activeHorizon,
          importWorksheet,
          sheetId
        );
      } else {
        res = await apiClient.importFromSheets({
          sheet_id: sheetId.trim() || null,
          worksheet_name: importWorksheet.trim() || "Students",
          credentials_json: credentialsJsonText.trim() || null,
          horizon: activeHorizon,
          allow_fallback: true,
        });
      }
      setImportRes(res);
      if (res.records.length > 0) {
        const batchScored = await apiClient.predictBatch(activeHorizon, res.records);
        onImportedAndScored(batchScored, "google_sheets");
      }
    } catch (err) {
      setError(err instanceof APIClientError ? err.messageAr : "فشل الاستيراد من Google Sheets.");
    } finally {
      setBusy(false);
    }
  };

  const runExport = async () => {
    setBusy(true);
    setError(null);
    try {
      const payloadStudents =
        customCohort.length > 0
          ? customCohort.map((st) => ({
              ...(st.raw_payload ?? {}),
              student_id: st.student_id,
              subject: st.subject,
              G1: st.G1 ?? 10,
              ...(activeHorizon === "late" && st.G2 !== null ? { G2: st.G2 } : {}),
              absences: st.absences ?? 4,
              failures: st.failures ?? 0,
              studytime: st.studytime ?? 2,
            }))
          : undefined;

      const res = await apiClient.exportToSheets({
        horizon: activeHorizon,
        students: payloadStudents,
        sheet_id: sheetId.trim() || null,
        worksheet_name: exportWorksheet.trim() || "AI_Intervention_Sync",
        credentials_json: credentialsJsonText.trim() || null,
        format: "both",
        allow_fallback: true,
      });
      setExportRes(res);
    } catch (err) {
      setError(err instanceof APIClientError ? err.messageAr : "تعذر تصدير النتائج.");
    } finally {
      setBusy(false);
    }
  };

  const runMonthlyPdf = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiClient.generateMonthlyPdfReports(activeHorizon);
      setPdfRes(res);
    } catch (err) {
      setError(err instanceof APIClientError ? err.messageAr : "تعذر توليد تقارير PDF الشهرية.");
    } finally {
      setBusy(false);
    }
  };

  const runOps = async (label: string, fn: () => Promise<string>) => {
    setBusy(true);
    setError(null);
    setOpsMessage(null);
    try {
      setOpsMessage(`${label}: ${await fn()}`);
    } catch (err) {
      setError(err instanceof APIClientError ? err.messageAr : `تعذر تنفيذ: ${label}`);
    } finally {
      setBusy(false);
    }
  };

  const runSyncAccess = () =>
    runOps("مزامنة صلاحيات جهات الاتصال", async () => {
      const res = await apiClient.syncContactsAccess();
      return `تم منح ${res.granted} صلاحية${res.skipped.length ? ` — تخطي: ${res.skipped.join("؛ ")}` : ""}`;
    });

  const runSendEmails = () =>
    runOps(testMode ? "إرسال تجريبي" : "إرسال تقارير الشهر", async () => {
      const emails = testEmails.split(",").map((e) => e.trim()).filter(Boolean);
      const res = await apiClient.sendMonthlyEmails(testMode, emails);
      return `أُرسل ${res.sent} إيميل لشهر ${res.month}${res.skipped.length ? ` — تخطي: ${res.skipped.join("؛ ")}` : ""}`;
    });

  const runClassSummary = () =>
    runOps("ملخص الفصل بالذكاء الاصطناعي", async () => {
      const res = await apiClient.classSummary(activeHorizon);
      setSummary(res);
      return res.ai_used ? "تم إنشاء الملخص بـ Gemini" : "تم إنشاء ملخص قالب احتياطي";
    });

  const runFollowups = () =>
    runOps("أحداث متابعة التقويم", async () => {
      const res = await apiClient.createFollowupEvents(activeHorizon);
      return res.message_ar ?? `أُنشئ ${res.created} حدث متابعة (تخطي مكرر: ${res.skipped})`;
    });

  return (
    <div className="space-y-6">
      <div className="editorial-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sheet className="h-6 w-6 text-emerald-700" />
              <h2 className="text-xl font-extrabold text-zinc-900">
                التكامل والمزامنة مع Google Sheets (مع بديل CSV / Excel المحلي)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              يُجرى التصدير والاستيراد بمعرّفات مجهّلة الهوية (<code className="ltr-num">STU-XXXX</code>) بعد حذف أي أعمدة PII وفق نظام PDPL. في حال عدم توفر اعتماد Service Account على الخادم، يعمل النظام تلقائياً ببديل CSV/Excel المتوافق مع Google Sheets.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50/70 px-3 py-1 text-xs font-bold text-emerald-900">
            <ShieldCheck className="h-3.5 w-3.5" />
            الدفعة النشطة الجاهزة للمزامنة:{" "}
            <span className="ltr-num">
              {customCohort.length > 0 ? `${customCohort.length} طالب` : "أعلى 25 من العينة"}
            </span>
          </span>
        </div>

        {/* Connection Config */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              معرّف جدول البيانات (Spreadsheet ID)
            </label>
            <input
              type="text"
              value={sheetId}
              onChange={(e) => setSheetId(e.target.value)}
              placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs ltr-num focus:border-emerald-800 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              ورقة الاستيراد (Import Worksheet)
            </label>
            <input
              type="text"
              value={importWorksheet}
              onChange={(e) => setImportWorksheet(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs ltr-num focus:border-emerald-800 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              ورقة التصدير (Export Worksheet)
            </label>
            <input
              type="text"
              value={exportWorksheet}
              onChange={(e) => setExportWorksheet(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs ltr-num focus:border-emerald-800 focus:outline-none"
            />
          </div>
        </div>

        {/* Optional In-Memory Service Account JSON */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-zinc-900">
              بيانات اعتماد Service Account JSON (اختياري — في الذاكرة فقط)
            </label>
            <input
              type="file"
              accept=".json"
              onChange={(e) => handleLoadJsonFile(e.target.files?.[0] ?? null)}
              className="text-xs"
            />
          </div>
          <textarea
            rows={3}
            value={credentialsJsonText}
            onChange={(e) => setCredentialsJsonText(e.target.value)}
            placeholder='{"type": "service_account", "client_email": "...", "private_key": "..."}'
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs ltr-num focus:border-emerald-800 focus:outline-none"
          />
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={checkStatus}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-900 bg-white px-4 py-2 text-xs font-bold text-zinc-900 hover:bg-stone-50 disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" />
            فحص حالة الربط
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => runImport(false)}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-950 disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4" />
            استيراد وتقييم الطلبة (Sheets / Fallback)
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={runExport}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
          >
            <CloudUpload className="h-4 w-4" />
            تصدير النتائج وخطط التحسين
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={runMonthlyPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4" />
            توليد تقارير PDF الشهرية
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={runSyncAccess}
            className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-bold disabled:opacity-60"
          >
            <Users className="h-4 w-4" />
            مزامنة صلاحيات جهات الاتصال
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={runSendEmails}
            className="btn-ai inline-flex items-center gap-2 px-4 py-2 text-xs font-bold disabled:opacity-60"
          >
            <Mail className="h-4 w-4" />
            إرسال تقارير الشهر بالإيميل
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={runClassSummary}
            className="inline-flex items-center gap-2 rounded-btn border border-ai-500 bg-white px-4 py-2 text-xs font-bold text-ai-600 shadow-card hover:shadow-lift disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            ملخص تنفيذي بالذكاء الاصطناعي
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={runFollowups}
            className="inline-flex items-center gap-2 rounded-btn border border-teal-600 bg-white px-4 py-2 text-xs font-bold text-teal-700 shadow-card hover:shadow-lift disabled:opacity-60"
          >
            <CalendarPlus className="h-4 w-4" />
            أحداث متابعة في التقويم
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-card border border-[#e5eaf1] bg-[#f5f7fb] p-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-800">
            <input
              type="checkbox"
              checked={testMode}
              onChange={(e) => setTestMode(e.target.checked)}
              className="h-4 w-4 accent-teal-600"
            />
            وضع التجربة (الإرسال للإيميلات التجريبية فقط)
          </label>
          <input
            type="text"
            value={testEmails}
            onChange={(e) => setTestEmails(e.target.value)}
            disabled={!testMode}
            placeholder="test@example.com, ..."
            className="min-w-[320px] flex-1 rounded-btn border border-slate-300 bg-white px-3 py-2 text-xs ltr-num disabled:opacity-50"
          />
          <span className="text-[11px] text-slate-500">
            الصلاحيات والإرسال يعتمدان على ورقة «جهات_الاتصال» في الشيت.
          </span>
        </div>

        {opsMessage && (
          <div className="mt-4 rounded-card border border-teal-200 bg-teal-50 p-4 text-xs font-semibold text-teal-950">
            {opsMessage}
          </div>
        )}

        {summary && (
          <div className="editorial-card mt-4 p-5">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-navy-800">
              <Sparkles className="h-4 w-4 text-ai-500" />
              الملخص التنفيذي لشهر {summary.month}
              {summary.ai_used ? " (Gemini)" : " (قالب احتياطي)"}
            </h3>
            <div className="whitespace-pre-wrap text-sm leading-8 text-zinc-800">
              {summary.summary_ar}
            </div>
          </div>
        )}

        {pdfRes && (
          <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-4 text-xs text-teal-950">
            <p className="font-bold">
              تم توليد {pdfRes.generated} تقرير PDF لشهر {pdfRes.month} — كل تقرير يُضاف صفحة
              جديدة داخل ملف الطالب نفسه، والرابط ثابت في الشيت.
            </p>
            <ul className="mt-2 space-y-1">
              {pdfRes.reports.map((r) => (
                <li key={r.student_id}>
                  <a href={r.pdf_url} target="_blank" rel="noreferrer"
                     className="font-bold text-teal-800 underline ltr-num">
                    {r.student_id}
                  </a>{" "}
                  — خطورة {r.risk_percent.toFixed(1)}% ({r.risk_level})
                  {r.ai_used ? " — نص بالذكاء الاصطناعي" : " — نص قالب احتياطي"}
                </li>
              ))}
            </ul>
            {pdfRes.errors.length > 0 && (
              <p className="mt-2 font-semibold text-rose-800">
                أخطاء: {pdfRes.errors.map((e) => e.student_id).join("، ")}
              </p>
            )}
          </div>
        )}

        {status && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex flex-wrap items-center gap-2 font-bold text-zinc-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-800" />
              <span>الوضع المكتشف: {status.mode === "credentialed" ? "ربط حي (Credentialed)" : "الوضع المحلي البديل (Local Fallback)"}</span>
              <span className="rounded bg-slate-200 px-2 py-0.5 ltr-num">
                gspread={String(status.gspread_installed)} | creds={String(status.credentials_configured)}
              </span>
            </div>
            <p className="mt-1 text-slate-700">{status.message_ar}</p>
          </div>
        )}
      </div>

      {/* Local CSV/Excel Fallback Upload */}
      <div className="editorial-card p-6">
        <h3 className="text-base font-extrabold text-zinc-900">
          استيراد ملف مُصدّر من Google Sheets (CSV / Excel Fallback)
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          إذا قمت بتنزيل جدولك من Google Sheets بصيغة CSV أو XLSX، ارفعه هنا ليتم فحصه وتقييمه وإضافته فوراً إلى الدفعة النشطة.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => setFallbackFile(e.target.files?.[0] ?? null)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={busy || !fallbackFile}
            onClick={() => runImport(true)}
            className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            استيراد الملف المحلي وتقييمه
          </button>
        </div>

        {importRes && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
            تم استيراد <strong className="ltr-num">{importRes.rows_imported}</strong> صف بنجاح (الوضع:{" "}
            <code className="ltr-num">{importRes.mode}</code> — المصدر:{" "}
            <code className="ltr-num">{importRes.source_format}</code>) وإضافتها إلى الدفعة النشطة.
          </div>
        )}
      </div>

      {/* Export Result & Instant CSV/XLSX Downloads */}
      {exportRes && (
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-sm">
          <h3 className="text-base font-extrabold text-zinc-900">ملخص المزامنة والتصدير</h3>
          <p className="mt-1 text-xs text-slate-700">{exportRes.message_ar}</p>
          <div className="mt-2 text-xs text-slate-600 ltr-num">
            Rows Synced: {exportRes.rows_synced} | Worksheet: {exportRes.worksheet_name} | Mode:{" "}
            {exportRes.mode}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {exportRes.csv_fallback_base64 && (
              <button
                type="button"
                onClick={() =>
                  downloadBase64File(
                    exportRes.csv_fallback_base64!,
                    `riyadh_schools_sync_${activeHorizon}.csv`,
                    "text/csv;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-950"
              >
                <Download className="h-4 w-4" />
                تنزيل CSV الجاهز لـ Google Sheets
              </button>
            )}

            {exportRes.xlsx_fallback_base64 && (
              <button
                type="button"
                onClick={() =>
                  downloadBase64File(
                    exportRes.xlsx_fallback_base64!,
                    `riyadh_schools_sync_${activeHorizon}.xlsx`,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <Download className="h-4 w-4" />
                تنزيل Excel (.xlsx)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
