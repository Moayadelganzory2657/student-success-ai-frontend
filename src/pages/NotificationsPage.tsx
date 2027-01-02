import { useMemo, useState } from "react";
import {
  BellRing,
  Check,
  CheckCheck,
  ChevronLeft,
  Inbox,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  derivedNotifications,
  NOTIFICATION_KIND_META,
} from "../components/NotificationsCenter";
import { Counter, Reveal, useParallaxScene } from "../components/motion";
import { formatDateTimeAr, roleLabelAr } from "../lib/arabic";
import {
  useNotifications,
  type NotificationItem,
  type NotificationKind,
  type NotificationViewer,
} from "../api/notificationsStructure";
import type { CohortStudentItem } from "../types/api";

/**
 * صفحة الإشعارات الكاملة: قائمة مُصفّاة حسب الدور من
 * GET /api/v1/notifications (مع بديل مشتق من بيانات الطلاب عند غياب
 * نقطة النهاية)، شارة غير المقروء، تعليم كمقروء / قراءة الكل، بحث
 * وتصفية بالنوع، وحالة فارغة واضحة.
 */
export function NotificationsPage({
  cohortStudents,
  viewer,
  onOpenProfile,
  onNavigateTab,
}: {
  cohortStudents: CohortStudentItem[];
  viewer: NotificationViewer;
  onOpenProfile: (student: CohortStudentItem) => void;
  onNavigateTab?: (tab: "dashboard" | "ai" | "structure") => void;
}) {
  const [filter, setFilter] = useState<NotificationKind | "all" | "unread">("all");
  const [query, setQuery] = useState("");
  const sceneRef = useParallaxScene<HTMLDivElement>(4);

  const fallback = useMemo(() => derivedNotifications(cohortStudents), [cohortStudents]);
  const { items, unreadCount, loading, source, refresh, markRead, markAllRead } =
    useNotifications(viewer, fallback);

  const kindsPresent = useMemo(() => {
    const counts = new Map<NotificationKind, number>();
    for (const n of items) counts.set(n.kind, (counts.get(n.kind) ?? 0) + 1);
    return [...counts.entries()];
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim();
    return items.filter((n) => {
      if (filter === "unread" && n.read) return false;
      if (filter !== "all" && filter !== "unread" && n.kind !== filter) return false;
      if (q && !`${n.title} ${n.body} ${n.studentId ?? ""}`.includes(q)) return false;
      return true;
    });
  }, [items, filter, query]);

  const highCount = items.filter((n) => n.kind === "high_risk" && !n.read).length;
  const readPct = items.length ? Math.round(((items.length - unreadCount) / items.length) * 100) : 100;

  const openItem = (item: NotificationItem) => {
    markRead(item.id);
    const student = item.studentId
      ? cohortStudents.find((s) => s.student_id === item.studentId)
      : undefined;
    if (student) onOpenProfile(student);
  };

  const chip = (active: boolean) =>
    `min-h-[44px] rounded-full px-4 py-2 text-sm font-extrabold ring-1 transition ${
      active
        ? "bg-navy-900 text-white ring-navy-900 shadow-card"
        : "bg-[var(--surface-card)] text-[var(--text-secondary)] ring-[var(--border-hairline)] hover:text-teal-700"
    }`;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <Reveal>
        <section
          ref={sceneRef}
          className="scene-3d relative overflow-hidden rounded-card bg-gradient-to-l from-navy-900 via-navy-800 to-teal-800 p-6 text-white shadow-lift sm:p-8"
          aria-label="ملخص الإشعارات"
        >
          <span aria-hidden data-depth="0.4" className="anim-aurora pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-teal-400/25 blur-3xl" />
          <span aria-hidden data-depth="0.7" className="pointer-events-none absolute -bottom-20 right-16 h-44 w-44 rounded-full bg-gold-400/15 blur-3xl" />
          <div className="preserve-3d relative flex flex-wrap items-center gap-5">
            <span
              aria-hidden
              data-depth="1"
              className="anim-float flex h-20 w-20 shrink-0 items-center justify-center rounded-[22px] bg-white/12 ring-1 ring-white/25 [transform:rotateX(10deg)_rotateY(-14deg)]"
            >
              <BellRing className="h-10 w-10 text-gold-400" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-2xl font-extrabold sm:text-3xl">الإشعارات والتنبيهات</h2>
              <p className="mt-1 max-w-2xl text-base font-semibold leading-relaxed text-white/80">
                ما يخص دورك ({roleLabelAr(viewer.role)}) فقط: خطورة عالية، تراجع مبكر،
                بيانات ناقصة، تقارير ومتابعات — مرتّبة بحيث يظهر غير المقروء أولًا.
              </p>
              <p className="mt-2 text-sm font-bold text-teal-100/90" role="status" aria-live="polite">
                {loading
                  ? "جارٍ تحميل الإشعارات من الخادم…"
                  : source === "server"
                    ? "متصل بخادم الإشعارات — القائمة محدّثة من النظام."
                    : "الخادم لا يقدّم إشعارات بعد؛ المعروض مشتق مباشرة من بيانات الطلاب الحالية."}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={refresh}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-btn bg-white/12 px-4 text-base font-extrabold text-white ring-1 ring-white/25 transition hover:bg-white/20"
              >
                <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} aria-hidden />
                تحديث
              </button>
              <button
                type="button"
                onClick={markAllRead}
                disabled={unreadCount === 0}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-btn bg-gold-400 px-4 text-base font-extrabold text-navy-950 transition hover:brightness-105 disabled:opacity-40"
              >
                <CheckCheck className="h-5 w-5" aria-hidden />
                قراءة الكل
              </button>
            </div>
          </div>

          <dl className="relative mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "غير مقروء", value: unreadCount, tone: "text-gold-400" },
              { label: "خطورة عالية غير مقروءة", value: highCount, tone: "text-rose-300" },
              { label: "إجمالي الإشعارات", value: items.length, tone: "text-white" },
              { label: "نسبة المقروء", value: readPct, suffix: "%", tone: "text-teal-200" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-white/8 px-4 py-3 ring-1 ring-white/15 backdrop-blur-sm"
              >
                <dd className={`font-display text-3xl font-extrabold ${stat.tone}`}>
                  <Counter value={stat.value} suffix={stat.suffix ?? ""} />
                </dd>
                <dt className="mt-0.5 text-sm font-bold text-white/75">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </section>
      </Reveal>

      {/* Filters */}
      <Reveal delay={60}>
        <div className="editorial-card flex flex-wrap items-center gap-2 p-4">
          <button type="button" onClick={() => setFilter("all")} className={chip(filter === "all")}>
            الكل ({items.length})
          </button>
          <button type="button" onClick={() => setFilter("unread")} className={chip(filter === "unread")}>
            غير المقروء ({unreadCount})
          </button>
          {kindsPresent.map(([kind, count]) => (
            <button key={kind} type="button" onClick={() => setFilter(kind)} className={chip(filter === kind)}>
              {NOTIFICATION_KIND_META[kind].label} ({count})
            </button>
          ))}
          <div className="relative ms-auto w-full sm:w-72">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في الإشعارات…"
              aria-label="بحث في الإشعارات"
              className="h-12 w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] pl-3 pr-11 text-base outline-none transition focus:border-teal-600"
            />
          </div>
        </div>
      </Reveal>

      {/* List / empty state */}
      {visible.length === 0 ? (
        <Reveal delay={100}>
          <section className="editorial-card px-6 py-14 text-center" aria-label="لا إشعارات">
            <span className="anim-float mx-auto flex h-24 w-24 items-center justify-center rounded-[26px] bg-teal-50 text-teal-600 ring-1 ring-teal-100 [transform:rotateX(10deg)_rotateY(-12deg)]">
              <Inbox className="h-12 w-12" aria-hidden />
            </span>
            <h3 className="mt-5 font-display text-xl font-extrabold">
              {loading ? "جارٍ التحميل…" : "صندوق الإشعارات فارغ"}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-base font-semibold leading-relaxed text-[var(--text-secondary)]">
              {query || filter !== "all"
                ? "لا إشعارات تطابق البحث أو التصفية الحالية — جرّب «الكل» أو امسح البحث."
                : "لا تنبيهات تحتاج انتباهك الآن. عند ارتفاع خطورة طالب أو تراجعه سيظهر التنبيه هنا فورًا."}
            </p>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab("dashboard")}
                className="btn-primary mt-6 px-6"
              >
                العودة إلى نظرة عامة
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
            )}
          </section>
        </Reveal>
      ) : (
        <ul className="space-y-3" aria-label="قائمة الإشعارات">
          {visible.map((item, i) => {
            const meta = NOTIFICATION_KIND_META[item.kind];
            const Icon = meta.icon;
            const hasStudent = Boolean(
              item.studentId && cohortStudents.some((s) => s.student_id === item.studentId)
            );
            return (
              <li key={item.id} className="anim-rise" style={{ animationDelay: `${Math.min(i, 10) * 50}ms` }}>
                <article
                  className={`editorial-card scene-3d relative flex items-start gap-4 overflow-hidden p-4 sm:p-5 ${
                    item.read ? "opacity-70" : ""
                  }`}
                >
                  {!item.read && (
                    <span aria-hidden className="absolute right-0 top-0 h-full w-1.5 bg-gradient-to-b from-gold-400 to-teal-500" />
                  )}
                  <span
                    aria-hidden
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ring-1 transition-transform duration-300 [transform:rotateX(10deg)_rotateY(-12deg)] hover:[transform:rotateX(0deg)_rotateY(0deg)_translateY(-3px)] ${meta.classes}`}
                  >
                    <Icon className="h-7 w-7" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-extrabold ring-1 ${meta.classes}`}>
                        {meta.label}
                      </span>
                      {!item.read && (
                        <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[13px] font-extrabold text-white">
                          جديد
                        </span>
                      )}
                      {item.createdAt && (
                        <time className="text-[13px] font-semibold text-[var(--text-muted)]">
                          {formatDateTimeAr(item.createdAt)}
                        </time>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-extrabold leading-snug">{item.title}</h3>
                    {item.body && (
                      <p className="mt-1 text-base font-semibold leading-relaxed text-[var(--text-secondary)]">
                        {item.body}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {hasStudent && (
                        <button
                          type="button"
                          onClick={() => openItem(item)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-btn bg-navy-900 px-4 text-sm font-extrabold text-white transition hover:bg-navy-800"
                        >
                          فتح ملف الطالب
                          <ChevronLeft className="h-4 w-4" aria-hidden />
                        </button>
                      )}
                      {!item.read && (
                        <button
                          type="button"
                          onClick={() => markRead(item.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 text-sm font-extrabold text-[var(--text-secondary)] transition hover:text-teal-700"
                        >
                          <Check className="h-4 w-4" aria-hidden />
                          تعليم كمقروء
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
