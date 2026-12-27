import { useCallback, useEffect, useState } from "react";
import { ClipboardList, Plus } from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import type { InterventionRow } from "../types/api";

function formatDate(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("ar-SA", { year: "numeric", month: "short", day: "numeric" });
}

/** Intervention log for one student: list + add form (hidden when read-only). */
export function InterventionLog({
  studentId,
  canWrite,
}: {
  studentId: string;
  canWrite: boolean;
}) {
  const [rows, setRows] = useState<InterventionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState("");
  const [result, setResult] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await apiClient.listInterventions(studentId));
    } catch (err) {
      setRows([]);
      setError(
        err instanceof APIClientError
          ? err.messageAr
          : "تعذر تحميل سجل التدخلات من الخادم."
      );
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!action.trim()) {
      setSaveError("اكتب إجراء التدخل أولًا.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await apiClient.createIntervention({
        student_id: studentId,
        action: action.trim(),
        result: result.trim() || undefined,
      });
      setAction("");
      setResult("");
      await load();
    } catch (err) {
      setSaveError(
        err instanceof APIClientError ? err.messageAr : "تعذر حفظ التدخل. حاول مرة أخرى."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="editorial-card p-5">
      <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-navy-900">
        <ClipboardList className="h-5 w-5 text-teal-600" /> سجل التدخلات
      </h3>

      {loading ? (
        <div className="skeleton h-20" aria-label="جارٍ تحميل سجل التدخلات" />
      ) : error ? (
        <div className="rounded-btn border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          {error}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-[#f5f7fb] px-4 py-3 text-sm text-[#64748b] ring-1 ring-[#e5eaf1]">
          لا تدخلات مسجلة لهذا الطالب بعد.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row, i) => (
            <li
              key={row.id ?? i}
              className="rounded-2xl bg-[#f5f7fb] px-4 py-3 ring-1 ring-[#e5eaf1]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-[#172033]">{row.action}</span>
                {(row.created_at || row.created_by) && (
                  <span className="text-[11px] font-semibold text-[#64748b]">
                    {formatDate(row.created_at)}
                    {row.created_by ? ` · ${row.created_by}` : ""}
                  </span>
                )}
              </div>
              {row.result && (
                <p className="mt-1 text-sm leading-relaxed text-[#64748b]">
                  <span className="font-bold text-teal-700">النتيجة: </span>
                  {row.result}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {canWrite && (
        <form
          className="mt-4 space-y-2.5 border-t border-dashed border-[#e5eaf1] pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <p className="text-sm font-extrabold text-navy-900">تسجيل تدخل جديد</p>
          <input
            value={action}
            onChange={(e) => setAction(e.target.value)}
            placeholder="إجراء التدخل — مثال: جلسة إرشادية + خطة مذاكرة أسبوعية"
            aria-label="إجراء التدخل"
            className="w-full rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-600"
          />
          <input
            value={result}
            onChange={(e) => setResult(e.target.value)}
            placeholder="النتيجة / الملاحظة (اختياري) — مثال: تحسّن الحضور، بانتظار قياس الشهر"
            aria-label="نتيجة التدخل"
            className="w-full rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-600"
          />
          {saveError && (
            <p role="alert" className="text-sm font-semibold text-rose-700">
              {saveError}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="btn-primary px-4 py-2.5 text-sm font-extrabold disabled:opacity-60"
          >
            <Plus className="ml-1 inline h-4 w-4" />
            {saving ? "جارٍ الحفظ…" : "حفظ التدخل"}
          </button>
        </form>
      )}
    </section>
  );
}
