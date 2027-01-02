import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  History,
  Inbox,
  KeyRound,
  Lightbulb,
  Loader2,
  Play,
  Radar,
  RefreshCw,
  ScanText,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import {
  QualityEmpty,
  QualityError,
  QualityLoading,
  errorTextAr,
} from "../components/QualitySections";
import type {
  AutomationApproval,
  AutomationPipeline,
  AutomationRun,
  AutomationRunStatus,
  AutomationScheduleEntry,
  AutomationStatusResponse,
} from "../types/api";

/**
 * «مركز الأتمتة والذكاء الاصطناعي» (admin/counselor) — pipeline cards with
 * run buttons, a human approvals queue, the schedule, and recent runs.
 * The six canonical pipelines always render; server status merges over
 * them by id. If the backend build has not shipped the automation routes
 * yet (404 / unreachable), the page degrades to a clear notice with the
 * cards shown as unavailable instead of breaking.
 */

interface PipelineDef {
  id: string;
  label: string;
  desc: string;
  icon: typeof ScanText;
  /** External side effects (emails, account changes): two-step confirm. */
  confirm: boolean;
}

const PIPELINES: PipelineDef[] = [
  {
    id: "extract_results",
    label: "استخراج النتائج AI",
    desc: "قراءة كشوف النتائج وتعبئة الحقول مع درجة ثقة لكل حقل.",
    icon: ScanText,
    confirm: false,
  },
  {
    id: "risk_scan",
    label: "فحص الخطورة",
    desc: "إعادة حساب خطورة كل طالب وتحديث التنبيهات المبكرة.",
    icon: Radar,
    confirm: false,
  },
  {
    id: "intervention_suggestions",
    label: "اقتراح التدخلات",
    desc: "اقتراحات تدخل للطلاب الأعلى خطورة، تنتظر اعتماد المرشد.",
    icon: Lightbulb,
    confirm: false,
  },
  {
    id: "monthly_reports",
    label: "التقارير الشهرية",
    desc: "توليد تقارير الطلاب الشهرية؛ الإرسال بعد الاعتماد فقط.",
    icon: FileText,
    confirm: true,
  },
  {
    id: "access_sync",
    label: "مزامنة الصلاحيات",
    desc: "مزامنة حسابات الدخول والأدوار من جهات الاتصال.",
    icon: KeyRound,
    confirm: true,
  },
  {
    id: "data_quality",
    label: "جودة البيانات",
    desc: "فحص اكتمال البيانات والقيم الشاذة قبل أي تحليل.",
    icon: ClipboardCheck,
    confirm: false,
  },
];

const pipelineLabel = (id: string, fallback?: string | null): string =>
  PIPELINES.find((p) => p.id === id)?.label ?? fallback ?? id;

type ChipStatus = AutomationRunStatus | "unavailable";

const STATUS_CHIPS: Record<ChipStatus, { label: string; className: string }> = {
  idle: { label: "جاهز", className: "bg-[var(--tint-blue-bg)] text-[var(--tint-blue-text)]" },
  queued: { label: "في الانتظار", className: "bg-[var(--tint-gold-bg)] text-[var(--tint-gold-text)]" },
  running: { label: "يعمل الآن", className: "bg-[var(--tint-teal-bg)] text-[var(--tint-teal-text)]" },
  success: { label: "آخر تشغيل ناجح", className: "bg-[var(--tint-teal-bg)] text-[var(--tint-teal-text)]" },
  failed: { label: "آخر تشغيل فشل", className: "bg-[var(--tint-red-bg)] text-[var(--tint-red-text)]" },
  disabled: { label: "معطَّل", className: "bg-[var(--surface-elevated)] text-[var(--text-secondary)]" },
  unknown: { label: "الحالة غير معروفة", className: "bg-[var(--surface-elevated)] text-[var(--text-secondary)]" },
  unavailable: { label: "غير متاح بعد", className: "bg-[var(--tint-gold-bg)] text-[var(--tint-gold-text)]" },
};

function StatusChip({ status }: { status: ChipStatus }) {
  const chip = STATUS_CHIPS[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-extrabold ${chip.className}`}
    >
      <span
        aria-hidden
        className={`h-2 w-2 rounded-full bg-current ${status === "running" ? "animate-pulse" : ""}`}
      />
      {chip.label}
    </span>
  );
}

const dateFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateFmt.format(date);
}

/** 404 = routes not deployed yet; anything else keeps its Arabic message. */
function automationErrorAr(err: unknown, fallback: string): string {
  if (err instanceof APIClientError && err.status === 404) {
    return "خدمة الأتمتة غير مُفعَّلة على الخادم بعد — ستعمل هذه الصفحة فور نشرها في الباك إند، دون أي تغيير هنا.";
  }
  return errorTextAr(err, fallback);
}

export function AutomationPage() {
  const [status, setStatus] = useState<AutomationStatusResponse | null>(null);
  const [approvals, setApprovals] = useState<AutomationApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [approvalsError, setApprovalsError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [decidingId, setDecidingId] = useState<string | number | null>(null);
  const confirmTimer = useRef<number | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const [statusRes, approvalsRes] = await Promise.allSettled([
      apiClient.getAutomationStatus(),
      apiClient.listAutomationApprovals(),
    ]);
    if (statusRes.status === "fulfilled") {
      setStatus(statusRes.value);
      setStatusError(null);
    } else {
      setStatusError(
        automationErrorAr(statusRes.reason, "تعذر جلب حالة خطوط التشغيل من الخادم.")
      );
    }
    if (approvalsRes.status === "fulfilled") {
      setApprovals(
        approvalsRes.value.filter(
          (a) => !a.status || /pending|waiting|queued|new/i.test(a.status)
        )
      );
      setApprovalsError(null);
    } else {
      setApprovalsError(
        automationErrorAr(approvalsRes.reason, "تعذر جلب قائمة الاعتمادات من الخادم.")
      );
    }
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(
    () => () => {
      if (confirmTimer.current) window.clearTimeout(confirmTimer.current);
    },
    []
  );

  const serverById = useMemo(() => {
    const map = new Map<string, AutomationPipeline>();
    for (const p of status?.pipelines ?? []) map.set(p.id, p);
    return map;
  }, [status]);

  /** Canonical six first, then any extra pipeline the server reports. */
  const cards = useMemo(() => {
    const known = PIPELINES.map((def) => ({ def, server: serverById.get(def.id) ?? null }));
    const extra = (status?.pipelines ?? [])
      .filter((p) => !PIPELINES.some((def) => def.id === p.id))
      .map((server) => ({
        def: {
          id: server.id,
          label: server.label_ar ?? server.id,
          desc: server.detail_ar ?? "",
          icon: Sparkles,
          confirm: true,
        } satisfies PipelineDef,
        server,
      }));
    return [...known, ...extra];
  }, [serverById, status]);

  const backendDown = statusError !== null && status === null;
  const runningCount = cards.filter((c) => c.server?.status === "running").length;
  const pendingCount = status?.pending_approvals ?? approvals.length;

  const scheduleRows: AutomationScheduleEntry[] = useMemo(() => {
    if (status?.schedule.length) return status.schedule;
    // Derive from pipeline cards when the server embeds schedule there.
    const derived = cards
      .filter((c) => c.server?.schedule_ar || c.server?.next_run_at)
      .map((c) => ({
        pipeline: c.def.id,
        label_ar: c.def.label,
        schedule_ar: c.server?.schedule_ar ?? null,
        next_run_at: c.server?.next_run_at ?? null,
        enabled: c.server ? c.server.status !== "disabled" : null,
      }));
    return derived;
  }, [status, cards]);

  const recentRuns: AutomationRun[] = status?.recent_runs ?? [];

  const handleRun = async (def: PipelineDef) => {
    if (def.confirm && confirmId !== def.id) {
      setConfirmId(def.id);
      if (confirmTimer.current) window.clearTimeout(confirmTimer.current);
      confirmTimer.current = window.setTimeout(() => setConfirmId(null), 5000);
      return;
    }
    setConfirmId(null);
    setRunningId(def.id);
    setNotice(null);
    try {
      const res = await apiClient.runAutomationPipeline(def.id);
      setNotice({
        kind: "success",
        text:
          res.message_ar ??
          (res.status === "queued"
            ? `أُضيف «${def.label}» إلى قائمة التشغيل.`
            : `بدأ تشغيل «${def.label}».`),
      });
      await load(true);
    } catch (err) {
      setNotice({
        kind: "error",
        text: automationErrorAr(err, `تعذر تشغيل «${def.label}». حاول مرة أخرى.`),
      });
    } finally {
      setRunningId(null);
    }
  };

  const handleDecide = async (approval: AutomationApproval, approve: boolean) => {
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
      await load(true);
    } catch (err) {
      setNotice({
        kind: "error",
        text: automationErrorAr(err, "تعذر تسجيل القرار. حاول مرة أخرى."),
      });
    } finally {
      setDecidingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <section className="editorial-card overflow-hidden">
        <div className="bg-gradient-to-l from-navy-900 via-navy-900 to-teal-800 px-5 py-5 text-white sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
                <Sparkles className="h-6 w-6 text-gold-400" aria-hidden />
                مركز الأتمتة والذكاء الاصطناعي
              </h2>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-navy-100">
                خطوط تشغيل تعمل بجدولة أو يدويًا، وكل إجراء مؤثر ينتظر اعتمادًا بشريًا
                قبل تنفيذه.
              </p>
              <p className="mt-3 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-gold-400">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                <span className="ltr-num">{cards.length}</span> خطوط تشغيل ·{" "}
                <span className="ltr-num">{runningCount}</span> يعمل الآن ·{" "}
                <span className="ltr-num">{pendingCount}</span> بانتظار الاعتماد
                {status?.updated_at && (
                  <>
                    {" "}· آخر تحديث {formatWhen(status.updated_at)}
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-btn bg-white/10 px-4 py-2.5 text-sm font-extrabold text-white ring-1 ring-white/25 transition hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
              تحديث
            </button>
          </div>
        </div>
      </section>

      {statusError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-gold-400/60 bg-[var(--tint-gold-bg)] px-4 py-3 text-sm font-bold leading-relaxed text-[var(--tint-gold-text)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p className="flex-1">{statusError}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="shrink-0 rounded-btn bg-white/60 px-3 py-1.5 text-xs font-extrabold ring-1 ring-gold-400/70 hover:bg-white"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm font-bold leading-relaxed ${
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

      {/* Pipeline cards */}
      <section aria-label="خطوط التشغيل">
        {loading && !status ? (
          <QualityLoading label="جارٍ جلب حالة خطوط التشغيل…" />
        ) : (
          <div className="scene-3d grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map(({ def, server }, index) => {
              const Icon = def.icon;
              const chipStatus: ChipStatus = backendDown
                ? "unavailable"
                : (server?.status ?? "unknown");
              const busy = runningId === def.id;
              const isRunning = server?.status === "running";
              const confirming = confirmId === def.id;
              return (
                <article
                  key={def.id}
                  style={{ animationDelay: `${index * 70}ms` }}
                  className={`tilt-card anim-rise editorial-card flex flex-col p-5 ${
                    isRunning ? "ring-2 ring-gold-400/70" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      aria-hidden
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-teal-600 text-white shadow-glow transition-transform duration-300 ease-spring motion-safe:hover:-translate-y-0.5 motion-safe:hover:rotate-[-4deg]"
                    >
                      <Icon className="h-6 w-6" />
                    </span>
                    <StatusChip status={chipStatus} />
                  </div>
                  <h3 className="mt-3 text-lg font-extrabold text-[var(--text-primary)]">
                    {def.label}
                  </h3>
                  {def.desc && (
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {def.desc}
                    </p>
                  )}
                  {server?.detail_ar && server.detail_ar !== def.desc && (
                    <p className="mt-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-[13px] font-semibold leading-relaxed text-[var(--text-secondary)]">
                      {server.detail_ar}
                    </p>
                  )}
                  <dl className="mt-3 space-y-1 text-[13px] font-semibold text-[var(--text-secondary)]">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="inline-flex items-center gap-1">
                        <History className="h-3.5 w-3.5" aria-hidden /> آخر تشغيل
                      </dt>
                      <dd>{formatWhen(server?.last_run_at ?? null)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden /> التشغيل التالي
                      </dt>
                      <dd>
                        {server?.schedule_ar ??
                          (server?.next_run_at ? formatWhen(server.next_run_at) : "يدوي")}
                      </dd>
                    </div>
                    {server?.pending_count != null && server.pending_count > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="inline-flex items-center gap-1">
                          <Inbox className="h-3.5 w-3.5" aria-hidden /> بانتظار الاعتماد
                        </dt>
                        <dd className="ltr-num font-extrabold text-[var(--tint-gold-text)]">
                          {server.pending_count}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <button
                    type="button"
                    onClick={() => void handleRun(def)}
                    disabled={backendDown || busy || isRunning || server?.status === "disabled"}
                    aria-label={`تشغيل ${def.label} الآن`}
                    title={
                      backendDown
                        ? "خدمة الأتمتة غير مُفعَّلة على الخادم بعد"
                        : isRunning
                          ? "هذا الخط يعمل الآن بالفعل"
                          : def.confirm
                            ? "إجراء مؤثر: اضغط مرتين للتأكيد"
                            : undefined
                    }
                    className={`mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-btn px-4 py-2.5 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      confirming
                        ? "bg-gradient-to-l from-gold-600 to-gold-500 text-navy-950 hover:brightness-105"
                        : "bg-gradient-to-l from-navy-900 to-teal-600 text-white hover:brightness-110"
                    }`}
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <Play className="h-4 w-4 -scale-x-100" aria-hidden />
                    )}
                    {busy
                      ? "جارٍ بدء التشغيل…"
                      : isRunning
                        ? "يعمل الآن"
                        : confirming
                          ? "اضغط مرة أخرى للتأكيد"
                          : "تشغيل الآن"}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Approvals queue */}
      <section className="editorial-card p-5 sm:p-6" aria-label="قائمة الاعتمادات">
        <h3 className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
          <Inbox className="h-5 w-5 text-teal-600" aria-hidden />
          بانتظار الاعتماد
          {approvals.length > 0 && (
            <span className="ltr-num rounded-full bg-gold-400 px-2.5 py-0.5 text-[13px] font-extrabold text-navy-950">
              {approvals.length}
            </span>
          )}
        </h3>
        <div className="mt-4">
          {loading && approvals.length === 0 && !approvalsError ? (
            <QualityLoading label="جارٍ جلب قائمة الاعتمادات…" />
          ) : approvalsError && !backendDown ? (
            <QualityError message={approvalsError} onRetry={() => void load()} />
          ) : approvals.length === 0 ? (
            <QualityEmpty
              title="لا شيء بانتظار الاعتماد"
              hint="عندما يقترح النظام تدخلًا أو تقريرًا للإرسال، سيظهر هنا لاعتماده أو رفضه قبل التنفيذ."
            />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {approvals.map((approval, index) => {
                const busy = decidingId === approval.id;
                return (
                  <li
                    key={String(approval.id)}
                    style={{ animationDelay: `${index * 60}ms` }}
                    className="anim-rise flex flex-col rounded-[20px] bg-[var(--surface-elevated)] p-4 ring-1 ring-[var(--border-hairline)]"
                  >
                    <p className="font-extrabold leading-relaxed text-[var(--text-primary)]">
                      {approval.title_ar}
                    </p>
                    {approval.detail_ar && (
                      <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {approval.detail_ar}
                      </p>
                    )}
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-semibold text-[var(--text-secondary)]">
                      {approval.pipeline && (
                        <span className="rounded-full bg-[var(--tint-blue-bg)] px-2 py-0.5 font-extrabold text-[var(--tint-blue-text)]">
                          {pipelineLabel(approval.pipeline)}
                        </span>
                      )}
                      {approval.student_id && (
                        <span>
                          الطالب <span className="ltr-num font-extrabold">{approval.student_id}</span>
                        </span>
                      )}
                      {approval.requested_by && <span>طلبها: {approval.requested_by}</span>}
                      {approval.created_at && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden />
                          {formatWhen(approval.created_at)}
                        </span>
                      )}
                    </p>
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDecide(approval, true)}
                        disabled={busy}
                        aria-label={`اعتماد: ${approval.title_ar}`}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-btn bg-gradient-to-l from-teal-700 to-teal-600 px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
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
                        onClick={() => void handleDecide(approval, false)}
                        disabled={busy}
                        aria-label={`رفض: ${approval.title_ar}`}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-btn border border-rose-300 bg-[var(--surface-card)] px-4 py-2.5 text-sm font-extrabold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                      >
                        <X className="h-4 w-4" aria-hidden />
                        رفض
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Schedule + recent runs */}
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="editorial-card p-5 sm:p-6" aria-label="جدولة التشغيل">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
            <CalendarClock className="h-5 w-5 text-teal-600" aria-hidden />
            الجدولة
          </h3>
          <div className="mt-4">
            {loading && !status ? (
              <QualityLoading label="جارٍ جلب الجدولة…" />
            ) : scheduleRows.length === 0 ? (
              <QualityEmpty
                title="لا جدولة معلنة بعد"
                hint="التشغيل يدوي من البطاقات أعلاه حتى يعلن الخادم مواعيد تلقائية."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="text-right text-[13px] font-bold text-[var(--text-secondary)]">
                      <th className="pb-2 font-bold">خط التشغيل</th>
                      <th className="pb-2 font-bold">الموعد</th>
                      <th className="pb-2 font-bold">التشغيل التالي</th>
                      <th className="pb-2 font-bold">الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scheduleRows.map((row) => (
                      <tr
                        key={row.pipeline}
                        className="border-t border-[var(--border-hairline)] align-middle"
                      >
                        <td className="py-2.5 font-extrabold text-[var(--text-primary)]">
                          {pipelineLabel(row.pipeline, row.label_ar)}
                        </td>
                        <td className="py-2.5 font-semibold text-[var(--text-secondary)]">
                          {row.schedule_ar ?? "—"}
                        </td>
                        <td className="py-2.5 font-semibold text-[var(--text-secondary)]">
                          {formatWhen(row.next_run_at)}
                        </td>
                        <td className="py-2.5">
                          {row.enabled === null ? (
                            <span className="font-semibold text-[var(--text-secondary)]">—</span>
                          ) : (
                            <StatusChip status={row.enabled ? "idle" : "disabled"} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="editorial-card p-5 sm:p-6" aria-label="آخر عمليات التشغيل">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
            <History className="h-5 w-5 text-teal-600" aria-hidden />
            آخر عمليات التشغيل
          </h3>
          <div className="mt-4">
            {loading && !status ? (
              <QualityLoading label="جارٍ جلب سجل التشغيل…" />
            ) : recentRuns.length === 0 ? (
              <QualityEmpty
                title="لا عمليات تشغيل مسجلة بعد"
                hint="ستظهر هنا نتيجة كل تشغيل يدوي أو مجدول فور حدوثه."
              />
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {recentRuns.slice(0, 12).map((run, index) => (
                  <li
                    key={String(run.id ?? `${run.pipeline}-${index}`)}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-[var(--text-primary)]">
                        {pipelineLabel(run.pipeline)}
                      </p>
                      {run.summary_ar && (
                        <p className="mt-0.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                          {run.summary_ar}
                        </p>
                      )}
                      <p className="mt-0.5 text-[13px] font-semibold text-[var(--text-secondary)]">
                        {formatWhen(run.started_at ?? run.finished_at)}
                        {run.triggered_by && <> · بدأها: {run.triggered_by}</>}
                      </p>
                    </div>
                    <StatusChip status={run.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
