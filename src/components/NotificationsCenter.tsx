import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Bell, DatabaseZap, TrendingDown } from "lucide-react";
import { changeDelta, studentClass, studentName } from "./widgets";
import type { CohortStudentItem } from "../types/api";
import { classLabelAr, isRiskLevel, subjectLabelAr } from "../lib/arabic";

type AlertKind = "high" | "decline" | "missing";

interface CohortAlert {
  kind: AlertKind;
  student: CohortStudentItem;
  title: string;
  desc: string;
}

const KIND_META: Record<
  AlertKind,
  { label: string; icon: typeof Bell; classes: string }
> = {
  high: {
    label: "خطورة عالية",
    icon: AlertTriangle,
    classes: "bg-rose-50 text-rose-600 ring-rose-200",
  },
  decline: {
    label: "تراجع مبكر",
    icon: TrendingDown,
    classes: "bg-amber-50 text-amber-600 ring-amber-200",
  },
  missing: {
    label: "بيانات ناقصة",
    icon: DatabaseZap,
    classes: "bg-indigo-50 text-indigo-600 ring-indigo-200",
  },
};

/** Derive alerts from the (role-filtered) cohort: high risk, early decline
 *  (G2 below G1), and missing core data. */
export function deriveAlerts(cohort: CohortStudentItem[]): CohortAlert[] {
  const alerts: CohortAlert[] = [];
  for (const st of cohort) {
    if (st.source_origin === "sample") continue;
    if (isRiskLevel(st.risk_level, "High")) {
      alerts.push({
        kind: "high",
        student: st,
        title: `${studentName(st)} — خطورة عالية ${st.risk_percent.toFixed(0)}%`,
        desc: `الفصل ${classLabelAr(studentClass(st))} · ${subjectLabelAr(st.subject)} · يحتاج مراجعة خطة خلال 48 ساعة`,
      });
    }
    const delta = changeDelta(st);
    if (delta !== null && delta <= -10) {
      alerts.push({
        kind: "decline",
        student: st,
        title: `${studentName(st)} — تراجع ${Math.abs(delta)}% بين الفترتين`,
        desc: `من درجة الفترة الأولى ${st.G1} إلى درجة الفترة الثانية ${st.G2} · الفصل ${classLabelAr(studentClass(st))}`,
      });
    }
    const missing: string[] = [];
    if (st.G1 === null || st.G1 === undefined) missing.push("درجة الفترة الأولى");
    if (st.absences === null || st.absences === undefined) missing.push("الغياب");
    if (studentClass(st) === "—") missing.push("الفصل");
    if (missing.length) {
      alerts.push({
        kind: "missing",
        student: st,
        title: `${studentName(st)} — بيانات ناقصة`,
        desc: `ينقص: ${missing.join("، ")} · أكملها من جدول البيانات أو الإدخال`,
      });
    }
  }
  const order: Record<AlertKind, number> = { high: 0, decline: 1, missing: 2 };
  return alerts.sort(
    (a, b) =>
      order[a.kind] - order[b.kind] ||
      b.student.risk_probability - a.student.risk_probability
  );
}

export function NotificationsCenter({
  cohortStudents,
  onOpenProfile,
}: {
  cohortStudents: CohortStudentItem[];
  onOpenProfile: (student: CohortStudentItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<AlertKind | "all">("all");
  const rootRef = useRef<HTMLDivElement>(null);

  const alerts = useMemo(() => deriveAlerts(cohortStudents), [cohortStudents]);
  const counts = useMemo(() => {
    const c: Record<AlertKind, number> = { high: 0, decline: 0, missing: 0 };
    for (const a of alerts) c[a.kind] += 1;
    return c;
  }, [alerts]);
  const visible = (filter === "all" ? alerts : alerts.filter((a) => a.kind === filter)).slice(0, 30);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`مركز الإشعارات: ${alerts.length} تنبيهًا`}
        title="مركز الإشعارات"
        className="relative inline-flex h-12 w-12 items-center justify-center rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:text-teal-700"
      >
        <Bell className="h-6 w-6" />
        {alerts.length > 0 && (
          <span className="absolute -left-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[13px] font-extrabold text-white ltr-num">
            {alerts.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="مركز الإشعارات"
          className="fixed inset-x-3 top-[84px] z-50 max-h-[calc(100dvh-96px)] overflow-y-auto rounded-card border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-lift sm:absolute sm:inset-x-auto sm:left-0 sm:top-[54px] sm:max-h-none sm:w-[26rem] sm:max-w-[calc(100vw-1.5rem)] sm:overflow-hidden"
        >
          <div className="bg-gradient-to-l from-navy-900 to-navy-800 px-5 py-4 text-white">
            <p className="font-display text-lg font-extrabold">مركز الإشعارات</p>
            <p className="mt-0.5 text-sm font-semibold text-white/75">
              {alerts.length} تنبيهًا من بيانات الطلاب الحالية
            </p>
          </div>
          <div className="flex flex-wrap gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-sm font-extrabold ring-1 ${
                filter === "all"
                  ? "bg-navy-900 text-white ring-navy-900"
                  : "bg-[var(--surface-card)] text-[var(--text-secondary)] ring-[var(--border-hairline)]"
              }`}
            >
              الكل ({alerts.length})
            </button>
            {(Object.keys(KIND_META) as AlertKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setFilter(kind)}
                className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-sm font-extrabold ring-1 ${
                  filter === kind
                    ? "bg-navy-900 text-white ring-navy-900"
                    : "bg-[var(--surface-card)] text-[var(--text-secondary)] ring-[var(--border-hairline)]"
                }`}
              >
                {KIND_META[kind].label} ({counts[kind]})
              </button>
            ))}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {visible.length === 0 ? (
              <p className="px-5 py-10 text-center text-base font-semibold leading-relaxed text-[var(--text-secondary)]">
                لا تنبيهات حاليًا — كل الطلاب ضمن النطاق الآمن أو لم تُحمَّل البيانات بعد.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visible.map((alert, i) => {
                  const Icon = KIND_META[alert.kind].icon;
                  return (
                    <li key={`${alert.kind}-${alert.student.student_id}-${i}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenProfile(alert.student);
                        }}
                        className="flex min-h-[64px] w-full items-start gap-3.5 px-4 py-3.5 text-right transition hover:bg-teal-50/60 dark:hover:bg-teal-600/10"
                      >
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${KIND_META[alert.kind].classes}`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-base font-extrabold leading-snug">
                            {alert.title}
                          </span>
                          <span className="mt-0.5 block text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
                            {alert.desc}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
