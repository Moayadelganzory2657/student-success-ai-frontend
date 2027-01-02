import { useCallback, useEffect, useState } from "react";
import { BookOpenCheck, Plus } from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import type { SubjectGradeRow } from "../types/api";
import { monthLabelAr, subjectLabelAr } from "../lib/arabic";

const COMMON_SUBJECTS = [
  "الرياضيات",
  "اللغة العربية",
  "اللغة الإنجليزية",
  "العلوم",
  "الدراسات الاجتماعية",
  "التربية الإسلامية",
  "الحاسب الآلي",
];

export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function barClass(pct: number): string {
  if (pct >= 85) return "bg-teal-600";
  if (pct >= 65) return "bg-emerald-500";
  if (pct >= 50) return "bg-amber-500";
  return "bg-rose-500";
}

/** Subject grades for one student/month: bars + entry mini-form (write roles). */
export function SubjectGrades({
  studentId,
  canWrite,
}: {
  studentId: string;
  canWrite: boolean;
}) {
  const [month, setMonth] = useState(currentMonth());
  const [rows, setRows] = useState<SubjectGradeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState("");
  const [notes, setNotes] = useState("");
  const [source, setSource] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.listSubjectGrades(studentId, month);
      setRows([...data].sort((a, b) => b.grade_percent - a.grade_percent));
    } catch (err) {
      setRows([]);
      setError(
        err instanceof APIClientError
          ? err.messageAr
          : "تعذر تحميل درجات المواد من الخادم."
      );
    } finally {
      setLoading(false);
    }
  }, [studentId, month]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const pct = Number(grade);
    if (!subject.trim()) {
      setSaveError("اختر المادة أو اكتب اسمها.");
      return;
    }
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setSaveError("أدخل الدرجة كنسبة بين 0 و100.");
      return;
    }
    if (!source.trim()) { setSaveError("اكتب مصدر الدرجة (كشف درجات / اختبار شهري) للتحقق."); return; }
    if (!window.confirm(`تأكيد الحفظ: ${subject.trim()} = ${pct}% لشهر ${month} — المصدر: ${source.trim()}`)) return;
    setSaving(true);
    setSaveError(null);
    try {
      await apiClient.createSubjectGrade({
        student_id: studentId,
        month,
        subject: subject.trim(),
        grade_percent: pct,
        teacher_notes: notes.trim() || undefined,
        source_reference: source.trim(),
        confirmed: true,
      });
      setSubject("");
      setGrade("");
      setNotes("");
      setSource("");
      await load();
    } catch (err) {
      setSaveError(
        err instanceof APIClientError ? err.messageAr : "تعذر حفظ الدرجة. حاول مرة أخرى."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="editorial-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-navy-900">
          <BookOpenCheck className="h-5 w-5 text-teal-600" /> درجات المواد
        </h3>
        <label className="flex items-center gap-2 text-sm font-bold text-[#64748b]">
          الشهر
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value || currentMonth())}
            aria-label="شهر درجات المواد"
            className="rounded-btn border border-[#e5eaf1] bg-white px-2.5 py-1.5 text-sm font-bold text-navy-900 outline-none focus:border-teal-600 ltr-num"
          />
        </label>
      </div>

      {loading ? (
        <div className="skeleton h-20" aria-label="جارٍ تحميل درجات المواد" />
      ) : error ? (
        <div className="rounded-btn border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          {error}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-[#f5f7fb] px-4 py-3 text-sm text-[#64748b] ring-1 ring-[#e5eaf1]">
          لا درجات مواد مسجلة لهذا الطالب في شهر {monthLabelAr(month)} بعد.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row, i) => (
            <li key={row.id ?? `${row.subject}-${i}`}>
              <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                <span className="font-extrabold text-[#172033]">{subjectLabelAr(row.subject)}</span>
                <span className="font-extrabold text-navy-900 ltr-num">
                  {Number(row.grade_percent).toFixed(0)}%
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`risk-bar-fill h-full rounded-full ${barClass(row.grade_percent)}`}
                  style={{ width: `${Math.max(0, Math.min(100, row.grade_percent))}%` }}
                />
              </div>
              {row.teacher_notes && (
                <p className="mt-1 text-xs leading-relaxed text-[#64748b]">
                  ملاحظة المعلم: {row.teacher_notes}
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
          <p className="text-sm font-extrabold text-navy-900">
            إدخال درجة مادة لشهر {monthLabelAr(month)}
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_8rem]">
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              list="subject-grade-subjects"
              placeholder="المادة — مثال: الرياضيات"
              aria-label="المادة"
              className="rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-600"
            />
            <datalist id="subject-grade-subjects">
              {COMMON_SUBJECTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <input
              value={grade}
              onChange={(e) => setGrade(e.target.value.replace(/[^\d.]/g, ""))}
              inputMode="decimal"
              placeholder="النسبة %"
              aria-label="الدرجة بالنسبة المئوية"
              className="rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-600 ltr-num"
            />
          </div>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="مصدر الدرجة للتحقق — مثال: كشف درجات اختبار مارس (إلزامي)"
            aria-label="مصدر الدرجة"
            className="w-full rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-600"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات المعلم (اختياري)"
            aria-label="ملاحظات المعلم"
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
            {saving ? "جارٍ الحفظ…" : "حفظ الدرجة"}
          </button>
        </form>
      )}
    </section>
  );
}
