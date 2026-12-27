import { useEffect, useState } from "react";
import { BadgeCheck, BadgeX, SearchCheck } from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import type { ReportVerifyResponse } from "../types/api";
import { formatDateAr, monthLabelAr, statusLabelAr } from "../lib/arabic";
import { LogoLockup } from "../components/Logo";

function formatDate(value?: string | null): string {
  return formatDateAr(value);
}

/** Public report verification (#/verify/:reportNumber) — no login, and the
 *  response intentionally contains no student data. */
export function VerifyReportPage({ reportNumber }: { reportNumber: string }) {
  const [input, setInput] = useState(reportNumber);
  const [result, setResult] = useState<ReportVerifyResponse | null>(null);
  const [checkedNumber, setCheckedNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = async (number: string) => {
    const clean = number.trim().toUpperCase();
    if (!clean) {
      setError("أدخل رقم التقرير المطبوع على التقرير.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await apiClient.verifyReport(clean);
      setResult(res);
      setCheckedNumber(clean);
    } catch (err) {
      if (err instanceof APIClientError && err.status === 404) {
        setResult({ valid: false });
        setCheckedNumber(clean);
      } else {
        setError(
          err instanceof APIClientError
            ? err.messageAr
            : "تعذر التحقق الآن. حاول مرة أخرى بعد قليل."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setInput(reportNumber);
    if (reportNumber) void check(reportNumber);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportNumber]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="sr-only">سند — التحقق من صحة التقرير</h1>
          <LogoLockup centered markClassName="h-20 w-20" nameClassName="text-4xl" />
          <p className="mt-2 text-sm text-[#64748b]">التحقق من صحة تقارير نجاح الطلاب</p>
        </div>

        <section className="editorial-card p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              window.location.hash = `#/verify/${encodeURIComponent(input.trim())}`;
              void check(input);
            }}
            className="space-y-3"
          >
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-[#172033]">رقم التقرير</span>
              <input
                dir="ltr"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="SND-YYYYMM-STUXXXX-0000"
                aria-label="رقم التقرير"
                className="w-full rounded-btn border border-[#e5eaf1] bg-white px-3 py-3 text-left text-sm font-bold outline-none transition focus:border-teal-600 ltr-num"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full px-4 py-3 text-sm font-extrabold disabled:opacity-60"
            >
              <SearchCheck className="ml-1 inline h-4 w-4" />
              {loading ? "جارٍ التحقق…" : "تحقق من التقرير"}
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-btn border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            >
              {error}
            </div>
          )}

          {result && !loading && (
            <div
              className={`mt-5 rounded-card border p-5 text-center ${
                result.valid
                  ? "border-emerald-200 bg-emerald-50"
                  : "border-rose-200 bg-rose-50"
              }`}
            >
              {result.valid ? (
                <BadgeCheck className="mx-auto h-12 w-12 text-emerald-600" />
              ) : (
                <BadgeX className="mx-auto h-12 w-12 text-rose-600" />
              )}
              <p
                className={`mt-2 text-lg font-extrabold ${
                  result.valid ? "text-emerald-800" : "text-rose-800"
                }`}
              >
                {result.valid ? "تقرير صحيح ومعتمد" : "التقرير غير موجود أو غير صالح"}
              </p>
              <p className="mt-1 text-sm font-bold text-navy-900 ltr-num">{checkedNumber}</p>
              {result.valid && (
                <dl className="mt-4 space-y-2 text-right text-sm">
                  <div className="flex items-center justify-between rounded-btn bg-white/70 px-3 py-2">
                    <dt className="font-bold text-[#64748b]">شهر التقرير</dt>
                    <dd className="font-extrabold text-navy-900">{monthLabelAr(result.month)}</dd>
                  </div>
                  <div className="flex items-center justify-between rounded-btn bg-white/70 px-3 py-2">
                    <dt className="font-bold text-[#64748b]">تاريخ الإصدار</dt>
                    <dd className="font-extrabold text-navy-900">{formatDate(result.issued_at)}</dd>
                  </div>
                  <div className="flex items-center justify-between rounded-btn bg-white/70 px-3 py-2">
                    <dt className="font-bold text-[#64748b]">الحالة</dt>
                    <dd className="font-extrabold text-navy-900">
                      {result.status ? statusLabelAr(result.status) : "صادر ومعتمد"}
                    </dd>
                  </div>
                </dl>
              )}
              {!result.valid && (
                <p className="mt-2 text-sm leading-relaxed text-rose-700">
                  تأكد من رقم التقرير كما هو مطبوع (بما فيه الشرطات)، أو تواصل مع إدارة
                  نظام سند للتحقق.
                </p>
              )}
            </div>
          )}

          <p className="mt-4 text-center text-xs leading-relaxed text-[#64748b]">
            صفحة التحقق لا تعرض أي بيانات عن الطالب — تؤكد فقط أن التقرير صادر من
            نظام سند.
          </p>
        </section>
      </div>
    </div>
  );
}
