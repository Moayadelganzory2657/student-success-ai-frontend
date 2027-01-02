import { useEffect, useState } from "react";
import { AlertTriangle, BookOpenCheck, ShieldCheck, X } from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import type { SubjectGradeRow } from "../types/api";

/**
 * إدخال درجة مادة مع التحقق المزدوج — mirrors backend/core/grade_validation.py.
 * The same rules run again server-side in POST /subject-grades, so this
 * panel is a friendly first check, never the only one:
 * range 0–100 (or raw grade vs subject max), required source/reference,
 * duplicate (same student/subject/term), sudden jump > 25 points vs the
 * previous term needs a written reason, and a confirmation-summary modal
 * must be approved before anything is saved (audit-logged by the backend).
 */

export const JUMP_THRESHOLD_POINTS = 25;

export function normalizeSubject(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[ً-ٰٟـ]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function previousMonth(month: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) return "";
  const year = Number(match[1]);
  const mon = Number(match[2]);
  return mon === 1
    ? `${year - 1}-12`
    : `${year}-${String(mon - 1).padStart(2, "0")}`;
}

export interface GradeFormValues {
  studentId: string;
  month: string;
  subject: string;
  gradePercent: number | null;
  gradeRaw: number | null;
  subjectMax: number | null;
  sourceReference: string;
}

/** Local (pre-modal) validation; returns Arabic error messages. */
export function validateGradeForm(values: GradeFormValues): string[] {
  const errors: string[] = [];
  if (!values.studentId.trim()) errors.push("معرّف الطالب مطلوب.");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(values.month))
    errors.push("اختر الشهر/الفترة.");
  if (!values.subject.trim()) errors.push("اسم المادة مطلوب.");
  if (values.gradePercent === null || !Number.isFinite(values.gradePercent)) {
    errors.push("أدخل الدرجة كنسبة مئوية بين 0 و100.");
  } else if (values.gradePercent < 0 || values.gradePercent > 100) {
    errors.push(
      `الدرجة ${values.gradePercent}% خارج النطاق المسموح (من 0 إلى 100).`
    );
  }
  if ((values.gradeRaw === null) !== (values.subjectMax === null)) {
    errors.push("عند إدخال الدرجة الخام يجب ذكر النهاية العظمى للمادة معها.");
  } else if (values.gradeRaw !== null && values.subjectMax !== null) {
    if (values.subjectMax <= 0) {
      errors.push("النهاية العظمى للمادة يجب أن تكون أكبر من صفر.");
    } else if (values.gradeRaw < 0 || values.gradeRaw > values.subjectMax) {
      errors.push(
        `الدرجة الخام ${values.gradeRaw} خارج نطاق المادة (من 0 إلى ${values.subjectMax}).`
      );
    } else if (values.gradePercent !== null) {
      const derived = (values.gradeRaw / values.subjectMax) * 100;
      if (Math.abs(derived - values.gradePercent) > 0.6) {
        errors.push(
          `النسبة لا تطابق الدرجة الخام: ${values.gradeRaw} من ${values.subjectMax} تساوي ${derived.toFixed(1)}% وليس ${values.gradePercent}%.`
        );
      }
    }
  }
  if (values.sourceReference.trim().length < 3) {
    errors.push(
      "مصدر الدرجة/مرجعها مطلوب (مثال: كشف درجات ديسمبر، اختبار 12/12) حتى يمكن الرجوع إليه عند المراجعة."
    );
  }
  return errors;
}

function findSubjectRow(
  rows: SubjectGradeRow[],
  subject: string
): SubjectGradeRow | null {
  const key = normalizeSubject(subject);
  return rows.find((row) => normalizeSubject(row.subject ?? "") === key) ?? null;
}

interface PendingCheck {
  duplicateGrade: number | null;
  previousGrade: number | null;
  jumpDelta: number | null;
}

const COMMON_SUBJECTS = [
  "الرياضيات",
  "اللغة العربية",
  "اللغة الإنجليزية",
  "العلوم",
  "الدراسات الاجتماعية",
  "التربية الإسلامية",
  "الحاسب الآلي",
];

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-800 focus:outline-none";
const labelClass = "mb-1 block text-xs font-bold text-slate-700";

export function GradeEntryPanel({
  defaultStudentId,
}: {
  defaultStudentId: string;
}) {
  const [studentId, setStudentId] = useState(defaultStudentId);
  const [month, setMonth] = useState(currentMonth());
  const [subject, setSubject] = useState("");
  const [gradePercent, setGradePercent] = useState("");
  const [gradeRaw, setGradeRaw] = useState("");
  const [subjectMax, setSubjectMax] = useState("");
  const [sourceReference, setSourceReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<PendingCheck | null>(null);
  const [confirmReason, setConfirmReason] = useState("");
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);

  // Follow the student id typed in the entry form above until edited here.
  useEffect(() => {
    setStudentId((prev) => (prev === "" ? defaultStudentId : prev));
  }, [defaultStudentId]);

  const formValues = (): GradeFormValues => ({
    studentId: studentId.trim(),
    month,
    subject: subject.trim(),
    gradePercent: gradePercent === "" ? null : Number(gradePercent),
    gradeRaw: gradeRaw === "" ? null : Number(gradeRaw),
    subjectMax: subjectMax === "" ? null : Number(subjectMax),
    sourceReference: sourceReference.trim(),
  });

  /** Step 1: validate locally, check duplicates/jump, open the summary. */
  const reviewBeforeSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const values = formValues();
    const errors = validateGradeForm(values);
    if (errors.length > 0) {
      setError(errors.join(" "));
      return;
    }
    setChecking(true);
    try {
      const [currentRows, previousRows] = await Promise.all([
        apiClient.listSubjectGrades(values.studentId, values.month),
        apiClient.listSubjectGrades(values.studentId, previousMonth(values.month)),
      ]);
      const duplicate = findSubjectRow(currentRows, values.subject);
      const previous = findSubjectRow(previousRows, values.subject);
      const pct = values.gradePercent as number;
      if (duplicate && Math.abs(Number(duplicate.grade_percent) - pct) < 1e-9) {
        setError(
          `هذه الدرجة مسجلة بالفعل لهذا الطالب في «${values.subject}» لشهر ${values.month} (${duplicate.grade_percent}%)، فلا حاجة لإدخالها مرة أخرى.`
        );
        return;
      }
      const previousGrade = previous ? Number(previous.grade_percent) : null;
      const delta = previousGrade === null ? null : pct - previousGrade;
      setConfirmReason("");
      setConfirmDuplicate(false);
      setPending({
        duplicateGrade: duplicate ? Number(duplicate.grade_percent) : null,
        previousGrade,
        jumpDelta:
          delta !== null && Math.abs(delta) > JUMP_THRESHOLD_POINTS ? delta : null,
      });
    } catch (err) {
      // Fail closed: without the stored rows we cannot rule out a
      // duplicate or a sudden jump, so nothing is saved unverified.
      setError(
        err instanceof APIClientError
          ? `تعذر التحقق من الدرجات المسجلة قبل الحفظ: ${err.messageAr} لم يتم حفظ أي شيء.`
          : "تعذر التحقق من الدرجات المسجلة قبل الحفظ. لم يتم حفظ أي شيء."
      );
    } finally {
      setChecking(false);
    }
  };

  const needsReason =
    pending !== null && (pending.duplicateGrade !== null || pending.jumpDelta !== null);
  const canConfirm =
    pending !== null &&
    (!needsReason || confirmReason.trim().length >= 3) &&
    (pending.duplicateGrade === null || confirmDuplicate);

  /** Step 2: the modal's explicit confirmation is the only save path. */
  const confirmSave = async () => {
    if (!pending || !canConfirm) return;
    const values = formValues();
    setSaving(true);
    setError(null);
    try {
      // apiClient's payload type predates the verification fields; the
      // backend requires them, and JSON.stringify sends the whole object.
      const payload = {
        student_id: values.studentId,
        month: values.month,
        subject: values.subject,
        grade_percent: values.gradePercent,
        teacher_notes: notes.trim() || undefined,
        source_reference: values.sourceReference,
        grade_raw: values.gradeRaw ?? undefined,
        subject_max: values.subjectMax ?? undefined,
        confirmed: true,
        confirm_duplicate: pending.duplicateGrade !== null,
        confirm_reason: confirmReason.trim() || undefined,
      } as Parameters<typeof apiClient.createSubjectGrade>[0];
      const saved = (await apiClient.createSubjectGrade(payload)) as unknown as {
        verification?: { flags?: string[] };
      };
      const flags = saved.verification?.flags ?? [];
      setPending(null);
      setSuccess(
        `تم حفظ درجة «${values.subject}» للطالب ${values.studentId} (${values.gradePercent}%) وسُجّلت في سجل التدقيق.` +
          (flags.length > 0 ? ` تنبيهات مؤكدة: ${flags.join("، ")}.` : "")
      );
      setGradePercent("");
      setGradeRaw("");
      setNotes("");
    } catch (err) {
      setPending(null);
      setError(
        err instanceof APIClientError
          ? err.messageAr
          : "تعذر حفظ الدرجة. حاول مرة أخرى."
      );
    } finally {
      setSaving(false);
    }
  };

  const values = formValues();

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2">
        <BookOpenCheck className="h-5 w-5 text-emerald-800" />
        <h3 className="text-base font-extrabold text-zinc-900">
          إدخال درجة مادة مع التحقق المزدوج
        </h3>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">
        قبل حفظ أي درجة نتحقق من: أن النسبة بين 0 و100 (أو الدرجة الخام ضمن
        النهاية العظمى للمادة)، وأن مصدر الدرجة مكتوب، وأنه لا توجد درجة
        مسجلة لنفس الطالب والمادة والشهر، وأن الدرجة لم تتغير فجأة بأكثر من{" "}
        {JUMP_THRESHOLD_POINTS} نقطة عن الشهر الماضي. بعدها تظهر نافذة ملخص
        للمراجعة والتأكيد، ويُسجَّل الحفظ في سجل التدقيق.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800"
        >
          {error}
        </div>
      )}
      {success && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
          {success}
        </div>
      )}

      <form onSubmit={reviewBeforeSave} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={labelClass}>معرّف الطالب المجهّل الهوية</label>
            <input
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="MAN-1001"
              className={`${inputClass} ltr-num`}
            />
          </div>
          <div>
            <label className={labelClass}>الشهر / الفترة</label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value || currentMonth())}
              className={`${inputClass} ltr-num`}
            />
          </div>
          <div>
            <label className={labelClass}>المادة</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              list="grade-entry-subjects"
              placeholder="مثال: الرياضيات"
              className={inputClass}
            />
            <datalist id="grade-entry-subjects">
              {COMMON_SUBJECTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <div>
            <label className={labelClass}>الدرجة بالنسبة المئوية (0–100)</label>
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={gradePercent}
              onChange={(e) => setGradePercent(e.target.value)}
              placeholder="مثال: 85"
              className={`${inputClass} ltr-num`}
            />
          </div>
          <div>
            <label className={labelClass}>
              الدرجة الخام والنهاية العظمى (اختياري)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                step="any"
                value={gradeRaw}
                onChange={(e) => setGradeRaw(e.target.value)}
                placeholder="الخام"
                aria-label="الدرجة الخام"
                className={`${inputClass} ltr-num`}
              />
              <span className="text-xs font-bold text-slate-500">من</span>
              <input
                type="number"
                min={0}
                step="any"
                value={subjectMax}
                onChange={(e) => setSubjectMax(e.target.value)}
                placeholder="العظمى"
                aria-label="النهاية العظمى للمادة"
                className={`${inputClass} ltr-num`}
              />
            </div>
            <p className="mt-0.5 text-[13px] text-slate-500">
              مثال: 34 من 40 تساوي 85%.
            </p>
          </div>
          <div>
            <label className={labelClass}>مصدر الدرجة / مرجعها (مطلوب)</label>
            <input
              type="text"
              value={sourceReference}
              onChange={(e) => setSourceReference(e.target.value)}
              placeholder="مثال: كشف درجات ديسمبر 2026"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className={labelClass}>ملاحظات المعلم (اختياري)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={checking || saving}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-emerald-900 disabled:opacity-60 transition"
        >
          <ShieldCheck className="h-4 w-4" />
          {checking ? "جارٍ التحقق من الدرجات المسجلة..." : "مراجعة الدرجة قبل الحفظ"}
        </button>
      </form>

      {/* Confirmation summary modal (double-check before save) */}
      {pending && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حفظ الدرجة"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h4 className="text-base font-extrabold text-zinc-900">
                راجع الدرجة قبل الحفظ
              </h4>
              <button
                type="button"
                onClick={() => setPending(null)}
                aria-label="إلغاء"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="font-bold text-slate-600">الطالب</dt>
                <dd className="font-extrabold ltr-num">{values.studentId}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="font-bold text-slate-600">المادة والشهر</dt>
                <dd className="font-extrabold">
                  {values.subject} — <span className="ltr-num">{values.month}</span>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="font-bold text-slate-600">الدرجة</dt>
                <dd className="font-extrabold ltr-num">
                  {values.gradePercent}%
                  {values.gradeRaw !== null && values.subjectMax !== null
                    ? ` (${values.gradeRaw} من ${values.subjectMax})`
                    : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="font-bold text-slate-600">المصدر / المرجع</dt>
                <dd className="font-extrabold">{values.sourceReference}</dd>
              </div>
              {pending.previousGrade !== null && (
                <div className="flex justify-between gap-3">
                  <dt className="font-bold text-slate-600">درجة الشهر الماضي</dt>
                  <dd className="font-extrabold ltr-num">{pending.previousGrade}%</dd>
                </div>
              )}
            </dl>

            {pending.duplicateGrade !== null && (
              <div className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  توجد درجة مسجلة لنفس الطالب والمادة والشهر (
                  <span className="ltr-num">{pending.duplicateGrade}%</span>).
                  الحفظ سيستبدلها بالدرجة الجديدة.
                </span>
              </div>
            )}
            {pending.jumpDelta !== null && (
              <div className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  تغيّر مفاجئ: من{" "}
                  <span className="ltr-num">{pending.previousGrade}%</span> إلى{" "}
                  <span className="ltr-num">{values.gradePercent}%</span> (فرق{" "}
                  <span className="ltr-num">
                    {Math.abs(pending.jumpDelta).toFixed(0)}
                  </span>{" "}
                  نقطة). تأكد أن الرقم صحيح وليس خطأ إدخال.
                </span>
              </div>
            )}

            {needsReason && (
              <div className="mt-3">
                <label className={labelClass}>
                  سبب التأكيد / التصحيح (مطلوب)
                </label>
                <textarea
                  value={confirmReason}
                  onChange={(e) => setConfirmReason(e.target.value)}
                  rows={2}
                  placeholder="مثال: تصحيح خطأ رصد، أو تحسّن بعد خطة دعم"
                  className={inputClass}
                />
              </div>
            )}
            {pending.duplicateGrade !== null && (
              <label className="mt-3 flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={confirmDuplicate}
                  onChange={(e) => setConfirmDuplicate(e.target.checked)}
                  className="h-4 w-4 accent-emerald-800"
                />
                أؤكد استبدال الدرجة المسجلة بالدرجة الجديدة
              </label>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={confirmSave}
                disabled={!canConfirm || saving}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-50 transition"
              >
                <ShieldCheck className="h-4 w-4" />
                {saving ? "جارٍ الحفظ..." : "تأكيد وحفظ الدرجة"}
              </button>
              <button
                type="button"
                onClick={() => setPending(null)}
                disabled={saving}
                className="rounded-xl border border-zinc-800 px-5 py-2.5 text-sm font-bold text-zinc-900 hover:bg-stone-50 disabled:opacity-50 transition"
              >
                رجوع للتصحيح
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
