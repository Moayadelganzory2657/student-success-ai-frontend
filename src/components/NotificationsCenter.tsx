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
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-btn border border-[#e5eaf1] bg-white text-navy-900 hover:text-teal-700"
      >
        <Bell className="h-4 w-4" />
        {alerts.length > 0 && (
          <span className="absolute -left-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white ltr-num">
            {alerts.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="مركز الإشعارات"
          className="absolute left-0 top-11 z-50 w-[min(92vw,24rem)] overflow-hidden rounded-card border border-[#e5eaf1] bg-white shadow-lift"
        >
          <div className="bg-navy-900 px-4 py-3 text-white">
            <p className="text-sm font-extrabold">مركز الإشعارات</p>
            <p className="text-xs text-slate-300">
              {alerts.length} تنبيهًا من بيانات الطلاب الحالية
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 border-b border-[#e5eaf1] px-3 py-2.5">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${
                filter === "all"
                  ? "bg-navy-900 text-white ring-navy-900"
                  : "bg-white text-[#64748b] ring-[#e5eaf1]"
              }`}
            >
              الكل ({alerts.length})
            </button>
            {(Object.keys(KIND_META) as AlertKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setFilter(kind)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${
                  filter === kind
                    ? "bg-navy-900 text-white ring-navy-900"
                    : "bg-white text-[#64748b] ring-[#e5eaf1]"
                }`}
              >
                {KIND_META[kind].label} ({counts[kind]})
              </button>
            ))}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {visible.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[#64748b]">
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
                        className="flex w-full items-start gap-3 px-4 py-3 text-right transition hover:bg-teal-50/50"
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${KIND_META[alert.kind].classes}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-bold text-[#172033]">
                            {alert.title}
                          </span>
                          <span className="block text-xs leading-relaxed text-[#64748b]">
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
