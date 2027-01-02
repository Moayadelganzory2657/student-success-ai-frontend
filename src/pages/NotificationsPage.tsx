import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ClipboardCheck,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import {
  derivedNotifications,
  NOTIFICATION_KIND_META,
} from "../components/NotificationsCenter";
import { formatDateTimeAr, roleLabelAr } from "../lib/arabic";
import {
  useNotifications,
  type NotificationItem,
  type NotificationKind,
  type NotificationViewer,
} from "../api/notificationsStructure";
import type { AutomationApproval, CohortStudentItem } from "../types/api";

/**
 * صفحة الإشعارات الكاملة: قائمة مُصفّاة حسب الدور من
 * GET /api/v1/notifications (مع بديل مشتق من بيانات الطلاب عند غياب
 * نقطة النهاية)، شارة غير المقروء، تعليم كمقروء / قراءة الكل، بحث
 * وتصفية بالنوع، وحالة فارغة واضحة.
 *
 * الاعتمادات مدمجة هنا (إدارة/مرشد فقط): النظام الذكي ينفّذ مهامه
 * الأساسية تلقائيًا في الخلفية بلا صفحة منفصلة، وما يحتاج قرارًا
 * بشريًا يظهر كطلب اعتماد مضمّن في هذه الصفحة
 * (GET /api/v1/automation/approvals +
 *  POST /api/v1/automation/approvals/{id}/decide).
 */
const APPROVAL_PIPELINE_AR: Record<string, string> = {
  extract_results: "استخراج النتائج",
  risk_scan: "فحص الخطورة",
  intervention_suggestions: "اقتراح التدخلات",
  monthly_reports: "التقارير الشهرية",
  access_sync: "مزامنة الصلاحيات",
  data_quality: "جودة البيانات",
};

/**
 * طلبات اعتماد النظام الذكي — مضمّنة في الإشعارات (لا صفحة أتمتة):
 * النظام ينفّذ مهامه الأساسية تلقائيًا، والإنسان يعتمد أو يرفض فقط
 * ما يحتاج قرارًا قبل تنفيذه. تُخفى كليًا عن غير الإدارة والمرشد.
 */
function InlineApprovals({
  cohortStudents,
  onOpenProfile,
}: {
  cohortStudents: CohortStudentItem[];
  onOpenProfile: (student: CohortStudentItem) => void;
}) {
  const [approvals, setApprovals] = useState<AutomationApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [decidingId, setDecidingId] = useState<string | number | null>(null);

  const errorAr = (err: unknown, fallback: string): string =>
    err instanceof APIClientError && err.status === 404
      ? "خدمة الاعتمادات غير مُفعَّلة على الخادم بعد — ستظهر الطلبات هنا فور تفعيلها، دون أي صفحة إضافية."
      : fallback;

  /** Silent reloads only replace the list on success (never resurrect a decided item). */
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const rows = await apiClient.listAutomationApprovals();
      setApprovals(rows.filter((a) => !a.status || /pending|waiting|queued|new/i.test(a.status)));
      setError(null);
    } catch (err) {
      if (!silent) setError(errorAr(err, "تعذر جلب طلبات الاعتماد من الخادم."));
    } finally {
      if (!silent) setLoading(false);
    }
    // errorAr is a pure helper defined above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (approval: AutomationApproval, approve: boolean) => {
    setDecidingId(approval.id);
    setNotice(null);
    try {
      const res = await apiClient.decideAutomationApproval(approval.id, approve);
      setApprovals((prev) => prev.filter((a) => a.id !== approval.id));
      setNotice({
        kind: "success",
        text:
          res.message_ar ??
          (approve
            ? `تم اعتماد «${approval.title_ar}» وسيُنفَّذ الآن.`
            : `تم رفض «${approval.title_ar}» ولن يُنفَّذ.`),
      });
      void load(true);
    } catch (err) {
      setNotice({ kind: "error", text: errorAr(err, "تعذر تسجيل القرار. حاول مرة أخرى.") });
    } finally {
      setDecidingId(null);
    }
  };

  return (
    <section className="editorial-card p-5" aria-label="طلبات اعتماد النظام الذكي">
      <div className="flex flex-wrap items-center gap-2">
        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--tint-teal-bg)] text-[var(--tint-teal-text)]">
          <ClipboardCheck className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex flex-wrap items-center gap-2 font-display text-xl font-extrabold">
            بانتظار اعتمادك
            {approvals.length > 0 && (
              <span className="ltr-num rounded-full bg-gold-400 px-2.5 py-0.5 text-[13px] font-extrabold text-navy-950">
                {approvals.length}
              </span>
            )}
          </h3>
          <p className="text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
            النظام الذكي ينفّذ مهامه الأساسية تلقائيًا — هنا فقط ما يحتاج قرارك قبل تنفيذه.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 text-sm font-extrabold text-[var(--text-secondary)] transition hover:text-teal-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
          تحديث
        </button>
      </div>

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`mt-4 flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm font-bold leading-relaxed ${
            notice.kind === "success"
              ? "border-teal-200 bg-teal-50 text-teal-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {notice.kind === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          )}
          <p className="flex-1">{notice.text}</p>
          <button
            type="button"
            aria-label="إغلاق التنبيه"
            onClick={() => setNotice(null)}
            className="shrink-0 rounded-full p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      <div className="mt-4">
        {loading && approvals.length === 0 && !error ? (
          <p className="flex items-center gap-2 py-4 text-base font-bold text-[var(--text-secondary)]" role="status">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            جارٍ جلب طلبات الاعتماد…
          </p>
        ) : error ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-gold-400/60 bg-[var(--tint-gold-bg)] px-4 py-3 text-sm font-bold leading-relaxed text-[var(--tint-gold-text)]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            <p className="min-w-0 flex-1">{error}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="min-h-[40px] shrink-0 rounded-btn bg-white/60 px-3 text-xs font-extrabold ring-1 ring-gold-400/70 hover:bg-white"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : approvals.length === 0 ? (
          <p className="flex items-center gap-2 py-2 text-base font-semibold leading-relaxed text-[var(--text-secondary)]">
            <ShieldCheck className="h-5 w-5 shrink-0 text-teal-600" aria-hidden />
            لا طلبات اعتماد معلّقة — كل ما يمكن تنفيذه تلقائيًا يُنفَّذ، وما يحتاج قرارك سيظهر هنا.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2" aria-label="قائمة طلبات الاعتماد">
            {approvals.map((approval) => {
              const busy = decidingId === approval.id;
              const student = approval.student_id
                ? cohortStudents.find((st) => st.student_id === approval.student_id)
                : undefined;
              return (
                <li
                  key={String(approval.id)}
                  className="flex flex-col rounded-[20px] bg-[var(--surface-elevated)] p-4 ring-1 ring-[var(--border-hairline)]"
                >
                  <p className="font-extrabold leading-relaxed">{approval.title_ar}</p>
                  {approval.detail_ar && (
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {approval.detail_ar}
                    </p>
                  )}
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-semibold text-[var(--text-secondary)]">
                    {approval.pipeline && (
                      <span className="rounded-full bg-[var(--tint-blue-bg)] px-2 py-0.5 font-extrabold text-[var(--tint-blue-text)]">
                        {APPROVAL_PIPELINE_AR[approval.pipeline] ?? approval.pipeline}
                      </span>
                    )}
                    {approval.student_id && (
                      <span>
                        الطالب <span className="ltr-num font-extrabold">{approval.student_id}</span>
                      </span>
                    )}
                    {approval.requested_by && <span>طلبها: {approval.requested_by}</span>}
                    {approval.created_at && <span>{formatDateTimeAr(approval.created_at)}</span>}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void decide(approval, true)}
                      disabled={busy}
                      aria-label={`اعتماد: ${approval.title_ar}`}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-btn bg-gradient-to-l from-teal-700 to-teal-600 px-4 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <Check className="h-4 w-4" aria-hidden />
                      )}
                      اعتماد
                    </button>
                    <button
                      type="button"
                      onClick={() => void decide(approval, false)}
                      disabled={busy}
                      aria-label={`رفض: ${approval.title_ar}`}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-btn border border-rose-300 bg-[var(--surface-card)] px-4 text-sm font-extrabold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      <X className="h-4 w-4" aria-hidden />
                      رفض
                    </button>
                    {student && (
                      <button
                        type="button"
                        onClick={() => onOpenProfile(student)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 text-sm font-extrabold text-[var(--text-secondary)] transition hover:text-teal-700"
                      >
                        ملف الطالب
                        <ChevronLeft className="h-4 w-4" aria-hidden />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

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
  const [tab, setTab] = useState<"list" | "approvals">("list");
  const [query, setQuery] = useState("");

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

  const canApprove = viewer.role === "admin" || viewer.role === "counselor";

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
      {/* Compact header: counts live on the filter chips below */}
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-[220px] flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-3xl font-extrabold">
            الإشعارات والتنبيهات
            {unreadCount > 0 && (
              <span className="ltr-num rounded-full bg-rose-600 px-2.5 py-0.5 text-[13px] font-extrabold text-white">{unreadCount} غير مقروء</span>
            )}
          </h1>
          <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]" role="status" aria-live="polite">
            ما يخص دورك ({roleLabelAr(viewer.role)}) فقط —{" "}
            {loading ? "جارٍ التحميل…" : source === "server" ? "محدّثة من النظام." : "مشتقة مباشرة من بيانات الطلاب الحالية."}
          </p>
        </div>
        <button type="button" onClick={refresh}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 font-extrabold transition hover:text-teal-700">
          <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} aria-hidden /> تحديث
        </button>
        <button type="button" onClick={markAllRead} disabled={unreadCount === 0}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-btn bg-navy-900 px-4 font-extrabold text-white transition hover:bg-navy-800 disabled:opacity-40">
          <CheckCheck className="h-5 w-5" aria-hidden /> قراءة الكل
        </button>
      </header>

      {canApprove && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="أقسام الإشعارات">
          {([
            { id: "list", label: "الإشعارات" },
            { id: "approvals", label: "بانتظار اعتمادك" },
          ] as const).map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-[48px] rounded-xl px-5 text-sm font-extrabold transition ${tab === t.id ? "bg-navy-900 text-white" : "border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-teal-600"}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      {(!canApprove || tab === "list") && (
        <>
      {/* Filters */}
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

      {/* List / empty state */}
      {visible.length === 0 ? (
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
        </>
      )}
      {canApprove && tab === "approvals" && (
          <InlineApprovals cohortStudents={cohortStudents} onOpenProfile={onOpenProfile} />
      )}
    </div>
  );
}
