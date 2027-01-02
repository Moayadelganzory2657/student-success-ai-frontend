import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellRing,
  Bot,
  CheckCheck,
  ClipboardList,
  DatabaseZap,
  FileText,
  Info,
  Settings2,
  TrendingDown,
} from "lucide-react";
import { changeDelta, studentClass, studentName } from "./widgets";
import type { CohortStudentItem } from "../types/api";
import { classLabelAr, formatDateTimeAr, isRiskLevel, subjectLabelAr } from "../lib/arabic";
import {
  useNotifications,
  type NotificationItem,
  type NotificationKind,
  type NotificationViewer,
} from "../api/notificationsStructure";

type AlertKind = "high" | "decline" | "missing";

interface CohortAlert {
  kind: AlertKind;
  student: CohortStudentItem;
  title: string;
  desc: string;
}

/** Derive alerts from the (role-filtered) cohort: high risk, early decline
 *  (G2 below G1), and missing core data. Used as the graceful fallback
 *  until GET /api/v1/notifications is available on the backend. */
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

const KIND_META: Record<
  NotificationKind,
  { label: string; icon: typeof Bell; classes: string }
> = {
  high_risk: {
    label: "خطورة عالية",
    icon: AlertTriangle,
    classes: "bg-rose-50 text-rose-600 ring-rose-200",
  },
  decline: {
    label: "تراجع مبكر",
    icon: TrendingDown,
    classes: "bg-amber-50 text-amber-600 ring-amber-200",
  },
  missing_data: {
    label: "بيانات ناقصة",
    icon: DatabaseZap,
    classes: "bg-indigo-50 text-indigo-600 ring-indigo-200",
  },
  report: {
    label: "تقارير",
    icon: FileText,
    classes: "bg-teal-50 text-teal-700 ring-teal-100",
  },
  task: {
    label: "متابعات",
    icon: ClipboardList,
    classes: "bg-teal-50 text-teal-700 ring-teal-100",
  },
  automation: {
    label: "أتمتة",
    icon: Bot,
    classes: "bg-indigo-50 text-indigo-600 ring-indigo-200",
  },
  system: {
    label: "النظام",
    icon: Settings2,
    classes: "bg-slate-50 text-slate-600 ring-slate-200",
  },
  info: {
    label: "معلومة",
    icon: Info,
    classes: "bg-teal-50 text-teal-700 ring-teal-100",
  },
};

export { KIND_META as NOTIFICATION_KIND_META };

/** Cohort alerts shaped as notifications (fallback source). */
export function derivedNotifications(cohort: CohortStudentItem[]): NotificationItem[] {
  const kindMap: Record<AlertKind, NotificationKind> = {
    high: "high_risk",
    decline: "decline",
    missing: "missing_data",
  };
  return deriveAlerts(cohort).map((a) => ({
    id: `derived:${a.kind}:${a.student.student_id}:${a.student.subject}`,
    kind: kindMap[a.kind],
    title: a.title,
    body: a.desc,
    createdAt: null,
    read: false,
    studentId: a.student.student_id,
    className: studentClass(a.student) === "—" ? null : studentClass(a.student),
    roles: [],
    derived: true,
  }));
}

export function NotificationsCenter({
  cohortStudents,
  onOpenProfile,
  viewer,
  onOpenAll,
}: {
  cohortStudents: CohortStudentItem[];
  onOpenProfile: (student: CohortStudentItem) => void;
  viewer?: NotificationViewer;
  /** Navigate to the full notifications page, when wired. */
  onOpenAll?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationKind | "all" | "unread">("all");
  const rootRef = useRef<HTMLDivElement>(null);

  const fallback = useMemo(() => derivedNotifications(cohortStudents), [cohortStudents]);
  const effectiveViewer: NotificationViewer = viewer ?? { role: "admin", userKey: "anon" };
  const { items, unreadCount, loading, source, markRead, markAllRead } = useNotifications(
    effectiveViewer,
    fallback
  );

  const kindsPresent = useMemo(() => {
    const counts = new Map<NotificationKind, number>();
    for (const n of items) counts.set(n.kind, (counts.get(n.kind) ?? 0) + 1);
    return [...counts.entries()];
  }, [items]);

  const visible = items
    .filter((n) =>
      filter === "all" ? true : filter === "unread" ? !n.read : n.kind === filter
    )
    .slice(0, 30);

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

  const openItem = (item: NotificationItem) => {
    markRead(item.id);
    const student = item.studentId
      ? cohortStudents.find((s) => s.student_id === item.studentId)
      : undefined;
    if (student) {
      setOpen(false);
      onOpenProfile(student);
    }
  };

  const chip = (active: boolean) =>
    `min-h-[40px] rounded-full px-3.5 py-1.5 text-sm font-extrabold ring-1 transition ${
      active
        ? "bg-navy-900 text-white ring-navy-900"
        : "bg-[var(--surface-card)] text-[var(--text-secondary)] ring-[var(--border-hairline)] hover:text-teal-700"
    }`;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`مركز الإشعارات: ${unreadCount} إشعارًا غير مقروء من ${items.length}`}
        title="مركز الإشعارات"
        className="scene-3d relative inline-flex h-12 w-12 items-center justify-center rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:text-teal-700"
      >
        {unreadCount > 0 ? (
          <BellRing className="anim-float h-6 w-6 text-teal-700" aria-hidden />
        ) : (
          <Bell className="h-6 w-6" aria-hidden />
        )}
        {unreadCount > 0 && (
          <span
            aria-hidden
            className="absolute -left-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[13px] font-extrabold text-white shadow-lift ltr-num"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="مركز الإشعارات"
          className="anim-rise fixed inset-x-3 top-[84px] z-50 max-h-[calc(100dvh-96px)] overflow-y-auto rounded-card border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-lift sm:absolute sm:inset-x-auto sm:left-0 sm:top-[54px] sm:max-h-none sm:w-[26rem] sm:max-w-[calc(100vw-1.5rem)] sm:overflow-hidden"
        >
          <div className="relative overflow-hidden bg-gradient-to-l from-navy-900 to-navy-800 px-5 py-4 text-white">
            <span aria-hidden className="anim-aurora pointer-events-none absolute -left-8 -top-12 h-28 w-28 rounded-full bg-teal-400/25 blur-2xl" />
            <span aria-hidden className="pointer-events-none absolute -bottom-14 right-10 h-24 w-24 rounded-full bg-gold-400/15 blur-2xl" />
            <div className="relative flex items-start gap-3">
              <span className="preserve-3d flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/12 ring-1 ring-white/20">
                <BellRing className="h-6 w-6 text-gold-400" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-extrabold">مركز الإشعارات</p>
                <p className="mt-0.5 text-sm font-semibold text-white/75">
                  {loading
                    ? "جارٍ تحميل الإشعارات…"
                    : unreadCount > 0
                      ? `${unreadCount} غير مقروء · ${items.length} إجمالًا`
                      : items.length > 0
                        ? "كل الإشعارات مقروءة"
                        : "لا إشعارات حاليًا"}
                  {source === "derived" && !loading ? " · من بيانات الطلاب الحالية" : ""}
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-btn bg-white/12 px-3 py-2 text-sm font-extrabold text-white ring-1 ring-white/20 transition hover:bg-white/20"
                >
                  <CheckCheck className="h-4 w-4" aria-hidden /> قراءة الكل
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
            <button type="button" onClick={() => setFilter("all")} className={chip(filter === "all")}>
              الكل ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={chip(filter === "unread")}
            >
              غير المقروء ({unreadCount})
            </button>
            {kindsPresent.map(([kind, count]) => (
              <button
                key={kind}
                type="button"
                onClick={() => setFilter(kind)}
                className={chip(filter === kind)}
              >
                {KIND_META[kind].label} ({count})
              </button>
            ))}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {visible.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <span className="anim-float mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
                  <CheckCheck className="h-8 w-8" aria-hidden />
                </span>
                <p className="mt-4 text-base font-extrabold">لا شيء يحتاج انتباهك الآن</p>
                <p className="mt-1 text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
                  {filter === "unread"
                    ? "قرأت كل الإشعارات. ستظهر هنا التنبيهات الجديدة فور وصولها."
                    : "لا تنبيهات حاليًا — كل الطلاب ضمن النطاق الآمن أو لم تُحمَّل البيانات بعد."}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visible.map((item, i) => {
                  const Icon = KIND_META[item.kind].icon;
                  return (
                    <li key={item.id} className="anim-rise" style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
                      <button
                        type="button"
                        onClick={() => openItem(item)}
                        aria-label={`${item.read ? "مقروء" : "غير مقروء"}: ${item.title}`}
                        className={`flex min-h-[64px] w-full items-start gap-3.5 px-4 py-3.5 text-right transition hover:bg-teal-50/60 dark:hover:bg-teal-600/10 ${
                          item.read ? "opacity-65" : ""
                        }`}
                      >
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-300 [transform:rotateX(8deg)_rotateY(-10deg)] hover:[transform:rotateX(0deg)_rotateY(0deg)_translateY(-2px)] ${KIND_META[item.kind].classes}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start gap-2">
                            <span className="block flex-1 text-base font-extrabold leading-snug">
                              {item.title}
                            </span>
                            {!item.read && (
                              <span aria-hidden className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-rose-600" />
                            )}
                          </span>
                          {item.body && (
                            <span className="mt-0.5 block text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
                              {item.body}
                            </span>
                          )}
                          {item.createdAt && (
                            <span className="mt-1 block text-[13px] font-semibold text-[var(--text-muted)]">
                              {formatDateTimeAr(item.createdAt)}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {onOpenAll && (
            <div className="border-t border-[var(--border-hairline)] px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenAll();
                }}
                className="btn-primary w-full !min-h-[48px] text-base"
              >
                عرض كل الإشعارات
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
