import { useCallback, useEffect, useMemo, useState } from "react";
import { History, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { apiClient } from "../api/client";
import {
  QualityEmpty,
  QualityError,
  QualityLoading,
  errorTextAr,
} from "../components/QualitySections";
import {
  auditActionLabelAr,
  formatDateTimeAr,
  localizeDataForDisplay,
  roleLabelAr,
} from "../lib/arabic";
import type { AuditEntry } from "../types/api";

/**
 * «سجل التدقيق» (admin only) — who did what, when, to which target.
 * Text filter + action filter + refresh; details localized for display.
 */

function detailsText(details: unknown): string {
  if (details === null || details === undefined || details === "") return "—";
  if (typeof details === "string") return details;
  try {
    return JSON.stringify(localizeDataForDisplay(details));
  } catch {
    return "—";
  }
}

export function AuditLogPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getAuditLog(200);
      setEntries(Array.isArray(res.entries) ? res.entries : []);
    } catch (err) {
      setError(errorTextAr(err, "تعذر جلب سجل التدقيق من الخادم."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const actions = useMemo(() => {
    const set = new Map<string, string>();
    for (const entry of entries) {
      const raw = String(entry.action ?? "").trim();
      if (raw) set.set(raw, auditActionLabelAr(raw));
    }
    return [...set.entries()].sort((a, b) => a[1].localeCompare(b[1], "ar"));
  }, [entries]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (actionFilter !== "all" && String(entry.action ?? "") !== actionFilter)
        return false;
      if (!needle) return true;
      const haystack = [
        entry.actor,
        roleLabelAr(entry.role),
        auditActionLabelAr(entry.action),
        entry.action,
        entry.target,
        detailsText(entry.details),
        formatDateTimeAr(entry.time),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [entries, query, actionFilter]);

  return (
    <div className="space-y-5">
      <section className="editorial-card overflow-hidden">
        <div className="bg-navy-900 px-5 py-5 text-white sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <History className="h-6 w-6 text-gold-400" aria-hidden /> سجل التدقيق
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-navy-100">
            توثيق الإجراءات الحساسة في النظام: من فعل ماذا ومتى وعلى أي هدف — دخول،
            تنبؤات، تقارير، تصدير بحثي، وتغييرات. هذه الصفحة لإدارة المدرسة فقط،
            والاطلاع عليها نفسه إجراء موثق.
          </p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-gold-400">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            آخر <span className="ltr-num">200</span> إجراء مسجل
            {entries.length > 0 && (
              <>
                {" "}· المعروض الآن <span className="ltr-num">{visible.length}</span> من{" "}
                <span className="ltr-num">{entries.length}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3 px-5 py-4 sm:px-6">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only">ابحث في سجل التدقيق</span>
            <Search
              className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-[#64748b]"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم أو بريد أو هدف أو تفصيل…"
              className="w-full rounded-btn border border-[#e5eaf1] bg-white py-2.5 pe-3 ps-9 text-sm text-navy-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25"
            />
          </label>
          <label className="text-sm font-bold text-[#172033]">
            نوع الإجراء
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              aria-label="تصفية سجل التدقيق حسب نوع الإجراء"
              className="mt-1 block rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm font-bold text-navy-900 outline-none focus:border-teal-600"
            >
              <option value="all">كل الإجراءات</option>
              {actions.map(([raw, label]) => (
                <option key={raw} value={raw}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-btn border border-[#e5eaf1] bg-white px-4 py-2.5 text-xs font-extrabold text-navy-900 hover:border-teal-600 hover:text-teal-700 disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> تحديث السجل
          </button>
        </div>
      </section>

      <section className="editorial-card p-5" aria-label="إدخالات سجل التدقيق">
        {loading ? (
          <QualityLoading label="جارٍ جلب سجل التدقيق…" />
        ) : error ? (
          <QualityError message={error} onRetry={() => void load()} />
        ) : entries.length === 0 ? (
          <QualityEmpty
            title="لا توجد إدخالات في سجل التدقيق بعد"
            hint="ستظهر هنا الإجراءات الحساسة فور تسجيلها على الخادم. إن استمر الفراغ رغم نشاط النظام، فقد لا يكون التسجيل مفعّلًا بعد."
          />
        ) : visible.length === 0 ? (
          <QualityEmpty
            title="لا إدخالات مطابقة للتصفية"
            hint="جرّب كلمة بحث أخرى أو أعد نوع الإجراء إلى «كل الإجراءات»."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-right text-[13px] font-bold text-[#64748b]">
                  <th className="pb-2 font-bold">الوقت</th>
                  <th className="pb-2 font-bold">المنفِّذ</th>
                  <th className="pb-2 font-bold">الدور</th>
                  <th className="pb-2 font-bold">الإجراء</th>
                  <th className="pb-2 font-bold">الهدف</th>
                  <th className="pb-2 font-bold">التفاصيل</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((entry, i) => (
                  <tr
                    key={`${entry.time ?? ""}-${entry.actor ?? ""}-${i}`}
                    className="border-t border-[#e5eaf1] align-top"
                  >
                    <td className="whitespace-nowrap py-2.5 font-semibold text-[#475569]">
                      {formatDateTimeAr(entry.time)}
                    </td>
                    <td className="py-2.5 font-bold text-[#172033]">
                      <span dir="auto">{entry.actor || "—"}</span>
                    </td>
                    <td className="py-2.5">{roleLabelAr(entry.role)}</td>
                    <td className="py-2.5">
                      <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-[13px] font-extrabold text-navy-800 ring-1 ring-navy-100">
                        {auditActionLabelAr(entry.action)}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <span dir="auto" className="font-semibold text-[#475569]">
                        {entry.target || "—"}
                      </span>
                    </td>
                    <td className="max-w-72 py-2.5 text-xs leading-relaxed text-[#64748b]">
                      <span dir="auto" className="break-words">
                        {detailsText(entry.details)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
