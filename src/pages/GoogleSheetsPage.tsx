import { useState } from "react";
import {
  CheckCircle2,
  CloudUpload,
  Download,
  FileSpreadsheet,
  FileText,
  KeyRound,
  RefreshCw,
  CalendarPlus,
  Mail,
  Sheet,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { Accordion, IconBadge, SectionHead, StatTile } from "../components/visual";

const INPUT =
  "w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-2.5 text-xs ltr-num focus:border-teal-600 focus:outline-none";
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
import { booleanLabelAr, modeLabelAr, monthLabelAr, riskLabelAr } from "../lib/arabic";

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
  const [importWorksheet, setImportWorksheet] = useState("الطلاب");
  const [exportWorksheet, setExportWorksheet] = useState("نتائج_الذكاء_الاصطناعي");
  // Kept strictly in memory — never saved to disk or localStorage
  const [credentialsJsonText, setCredentialsJsonText] = useState("");
  const [fallbackFile, setFallbackFile] = useState<File | null>(null);

  const [status, setStatus] = useState<SheetsStatusResponse | null>(null);
  const [importRes, setImportRes] = useState<SheetsImportResponse | null>(null);
  const [exportRes, setExportRes] = useState<SheetsExportResponse | null>(null);
  const [pdfRes, setPdfRes] = useState<StudentPdfBatchResponse | null>(null);
  const [testMode, setTestMode] = useState(true);
  const [testEmails, setTestEmails] = useState(
    "mjgegvdj@gmail.com"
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
      setError("تعذر قراءة ملف بيانات اعتماد حساب الخدمة.");
    }
  };

  const checkStatus = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiClient.getSheetsStatus(sheetId);
      setStatus(res);
    } catch (err) {
      setError(err instanceof APIClientError ? err.messageAr : "تعذر فحص حالة جداول بيانات جوجل.");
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
          setError("اختر ملفًا جدوليًا (CSV) أو ملف إكسل (.xlsx) أولاً للاستيراد المحلي.");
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
          worksheet_name: importWorksheet.trim() || "الطلاب",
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
      setError(err instanceof APIClientError ? err.messageAr : "فشل الاستيراد من جداول بيانات جوجل.");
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
        worksheet_name: exportWorksheet.trim() || "نتائج_الذكاء_الاصطناعي",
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
      return `أُرسل ${res.sent} بريد إلكتروني لشهر ${monthLabelAr(res.month)}${res.skipped.length ? ` — تخطي: ${res.skipped.join("؛ ")}` : ""}`;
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

  const actions = [
    { icon: RefreshCw, tone: "navy" as const, title: "فحص الربط", text: "حالة الاتصال والاعتماد", onClick: checkStatus, primary: false },
    { icon: FileSpreadsheet, tone: "teal" as const, title: "استيراد وتقييم", text: "من الجدول أو البديل المحلي", onClick: () => runImport(false), primary: true },
    { icon: CloudUpload, tone: "mint" as const, title: "تصدير النتائج", text: "النتائج وخطط التحسين", onClick: runExport, primary: true },
    { icon: FileText, tone: "gold" as const, title: "تقارير PDF", text: "التقارير الشهرية للطلاب", onClick: runMonthlyPdf, primary: false },
    { icon: Users, tone: "violet" as const, title: "مزامنة الصلاحيات", text: "من ورقة «جهات_الاتصال»", onClick: runSyncAccess, primary: false },
    { icon: Mail, tone: "rose" as const, title: "إرسال التقارير", text: testMode ? "وضع تجريبي — عناوين الاختبار فقط" : "تقارير الشهر بالبريد", onClick: runSendEmails, primary: false },
    { icon: Sparkles, tone: "violet" as const, title: "ملخص تنفيذي", text: "بالذكاء الاصطناعي", onClick: runClassSummary, primary: false },
    { icon: CalendarPlus, tone: "amber" as const, title: "أحداث متابعة", text: "إنشاء أحداث في التقويم", onClick: runFollowups, primary: false },
  ];

  const renderAction = (a: (typeof actions)[number]) => {
    const Icon = a.icon;
    return (
      <button key={a.title} type="button" disabled={busy} onClick={a.onClick}
        className={`tilt-card flex min-h-[76px] items-start gap-3 rounded-[20px] p-4 text-right ring-1 transition disabled:opacity-60 ${a.primary ? "bg-teal-700 text-white ring-teal-700 hover:bg-teal-800" : "bg-[var(--surface-elevated)] ring-[var(--border-hairline)] hover:ring-teal-600"}`}>
        <IconBadge icon={<Icon />} tone={a.tone} />
        <span className="min-w-0">
          <span className="block text-base font-extrabold leading-snug">{a.title}</span>
          <span className={`mt-0.5 block text-[13px] font-semibold leading-relaxed ${a.primary ? "text-white/85" : "text-[var(--text-secondary)]"}`}>{a.text}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <div className="editorial-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <SectionHead
            icon={<Sheet />}
            tone="mint"
            title="جداول بيانات جوجل"
            sub={`مزامنة بمعرّفات مجهولة STU-XXXX — ${customCohort.length > 0 ? `${customCohort.length} طالبًا جاهزًا للمزامنة` : "الأعلى من العينة للمزامنة"}`}
          />
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {actions.slice(0, 3).map(renderAction)}
        </div>

        {opsMessage && (
          <div className="mt-4 rounded-card border border-teal-200 bg-teal-50 p-4 text-xs font-semibold text-teal-950 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-100">
            {opsMessage}
          </div>
        )}

        {summary && (
          <div className="mt-4">
            <Accordion icon={<Sparkles />} tone="violet" defaultOpen
              title={`الملخص التنفيذي — ${monthLabelAr(summary.month)} ${summary.ai_used ? "(Gemini)" : "(قالب احتياطي)"}`}>
              <div className="whitespace-pre-wrap text-sm leading-8 text-[var(--text-primary)]">{summary.summary_ar}</div>
            </Accordion>
          </div>
        )}

        {pdfRes && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:max-w-md">
              <StatTile value={String(pdfRes.generated)} label={`تقرير PDF — ${monthLabelAr(pdfRes.month)}`} tone="teal" />
              <StatTile value={String(pdfRes.errors.length)} label="أخطاء توليد" tone={pdfRes.errors.length ? "rose" : "mint"} />
            </div>
            <p className="text-[13px] font-semibold text-[var(--text-secondary)]">
              كل تقرير صفحة جديدة داخل ملف الطالب نفسه، والرابط ثابت في جدول البيانات.
            </p>
            <Accordion icon={<FileText />} tone="teal" defaultOpen title={`روابط التقارير (${pdfRes.reports.length})`}>
              <ul className="space-y-1.5">
                {pdfRes.reports.map((r) => (
                  <li key={r.student_id}>
                    <a href={r.pdf_url} target="_blank" rel="noreferrer" className="font-bold text-teal-700 underline ltr-num dark:text-teal-200">
                      {r.student_id}
                    </a>{" "}
                    — خطورة {riskLabelAr(r.risk_level)} ({r.risk_percent.toFixed(1)}%)
                    {r.ai_used ? " — نص بالذكاء الاصطناعي" : " — نص قالب احتياطي"}
                  </li>
                ))}
              </ul>
              {pdfRes.errors.length > 0 && (
                <p className="font-semibold text-rose-700 dark:text-rose-300">
                  أخطاء: {pdfRes.errors.map((e) => e.student_id).join("، ")}
                </p>
              )}
            </Accordion>
          </div>
        )}

        {status && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatTile value={modeLabelAr(status.mode)} label="الوضع المكتشف" tone="mint" />
              <StatTile value={booleanLabelAr(status.gspread_installed)} label="مكتبة الربط متوفرة" tone="navy" />
              <StatTile value={booleanLabelAr(status.credentials_configured)} label="الاعتماد مضبوط" tone="gold" />
            </div>
            <p className="flex items-start gap-2 text-sm font-semibold text-[var(--text-secondary)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden />
              {status.message_ar}
            </p>
          </div>
        )}

        {importRes && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatTile value={String(importRes.rows_imported)} label="صف مستورد للدفعة النشطة" tone="mint" />
            <StatTile value={modeLabelAr(importRes.mode)} label="وضع الاستيراد" tone="navy" />
            <StatTile value={modeLabelAr(importRes.source_format)} label="مصدر الملف" tone="gold" />
          </div>
        )}

        {exportRes && (
        <div className="mt-4 border-t border-[var(--border-hairline)] pt-4">
          <SectionHead icon={<CloudUpload />} tone="mint" title="ملخص المزامنة والتصدير" sub={exportRes.message_ar} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatTile value={String(exportRes.rows_synced)} label="صف مُزامَن" tone="mint" />
            <StatTile value={exportRes.worksheet_name} label="ورقة العمل" tone="navy" />
            <StatTile value={modeLabelAr(exportRes.mode)} label="وضع التصدير" tone="gold" />
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            {exportRes.csv_fallback_base64 && (
              <button type="button"
                onClick={() => downloadBase64File(exportRes.csv_fallback_base64!, `sanad_sync_${activeHorizon}.csv`, "text/csv;charset=utf-8")}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-navy-900 px-5 text-sm font-bold text-white transition hover:bg-navy-950">
                <Download className="h-4 w-4" aria-hidden /> تنزيل CSV
              </button>
            )}
            {exportRes.xlsx_fallback_base64 && (
              <button type="button"
                onClick={() => downloadBase64File(exportRes.xlsx_fallback_base64!, `sanad_sync_${activeHorizon}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white transition hover:bg-emerald-800">
                <Download className="h-4 w-4" aria-hidden /> تنزيل Excel
              </button>
            )}
          </div>
        </div>
      )}
      </div>

      <section className="space-y-3" aria-label="إعدادات وعمليات إضافية">
        <Accordion icon={<Sheet />} tone="mint" title="إعداد الربط والإرسال">
        {/* Connection Config */}
        <div className="mt-2 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">معرّف جدول البيانات</label>
            <input type="text" value={sheetId} onChange={(e) => setSheetId(e.target.value)}
              placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms" className={INPUT} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">ورقة الاستيراد</label>
            <input type="text" value={importWorksheet} onChange={(e) => setImportWorksheet(e.target.value)} className={INPUT} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">ورقة التصدير</label>
            <input type="text" value={exportWorksheet} onChange={(e) => setExportWorksheet(e.target.value)} className={INPUT} />
          </div>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <Accordion icon={<KeyRound />} tone="gold" title="اعتماد حساب الخدمة JSON (اختياري)">
            <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />في الذاكرة فقط — لا يُحفظ على القرص.</p>
            <input type="file" accept=".json" onChange={(e) => handleLoadJsonFile(e.target.files?.[0] ?? null)} className="text-xs" />
            <textarea rows={3} value={credentialsJsonText} onChange={(e) => setCredentialsJsonText(e.target.value)}
              placeholder='{"type": "service_account", "client_email": "...", "private_key": "..."}' className={INPUT} />
          </Accordion>
          <Accordion icon={<Mail />} tone="rose" title={`إعداد إرسال التقارير — ${testMode ? "تجريبي" : "فعلي"}`}>
            <label className="flex cursor-pointer items-center gap-2 font-bold text-[var(--text-primary)]">
              <input type="checkbox" checked={testMode} onChange={(e) => setTestMode(e.target.checked)} className="h-4 w-4 accent-teal-600" />
              وضع التجربة (عناوين الاختبار فقط)
            </label>
            <input type="text" value={testEmails} onChange={(e) => setTestEmails(e.target.value)} disabled={!testMode}
              placeholder="test@example.com, ..." className={`${INPUT} disabled:opacity-50`} />
            <p>الصلاحيات والإرسال من ورقة «جهات_الاتصال».</p>
          </Accordion>
        </div>

        </Accordion>
        <Accordion icon={<Sparkles />} tone="violet" title="عمليات أخرى: تقارير وصلاحيات وملخص ومتابعات">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {actions.slice(3).map(renderAction)}
          </div>
        </Accordion>
        <Accordion icon={<Upload />} tone="amber" title="بديل محلي — CSV أو XLSX من جداول جوجل">
        <div className="flex flex-wrap items-center gap-3">
          <input type="file" accept=".csv,.xlsx" onChange={(e) => setFallbackFile(e.target.files?.[0] ?? null)}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs" />
          <button type="button" disabled={busy || !fallbackFile} onClick={() => runImport(true)}
            className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-900 disabled:opacity-50">
            استيراد وتقييم الملف
          </button>
        </div>
        </Accordion>
      </section>
    </div>
  );
}
