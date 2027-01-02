import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  Archive,
  ArrowRight,
  BarChart3,
  BellRing,
  BookOpenCheck,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  ClipboardList,
  Download,
  FileDown,
  FileText,
  Flag,
  Gauge,
  History,
  LayoutDashboard,
  Loader2,
  NotebookPen,
  Plus,
  RefreshCw,
  ShieldAlert,
  StickyNote,
  Target,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import { RiskBadge } from "../components/RiskBadge";
import {
  ProgressChart,
  StatusPill,
  StudentAvatar,
  averagePct,
  changeDelta,
  planStatus,
  studentClass,
  studentName,
} from "../components/widgets";
import { Accordion, IconBadge, SectionHead, StatTile, Timeline, type Tone } from "../components/visual";
import { InterventionLog } from "../components/InterventionLog";
import { StudentExplainWhatIf } from "../components/StudentExplainWhatIf";
import { SubjectGrades } from "../components/SubjectGrades";
import { APIClientError, apiClient, downloadTextFile } from "../api/client";
import type {
  CohortStudentItem,
  HorizonType,
  StudentArchive,
  SubjectGradeRow,
} from "../types/api";
import {
  auditActionLabelAr,
  classLabelAr,
  formatDateAr,
  formatDateTimeAr,
  isRiskLevel,
  monthLabelAr,
  riskLabelAr,
  statusLabelAr,
  subjectLabelAr,
} from "../lib/arabic";

interface StudentProfilePageProps {
  student: CohortStudentItem | null;
  onBack: () => void;
  onOpenPlan: (student: CohortStudentItem) => void;
  onOpenReports: () => void;
  /** Admin/teacher can add interventions, subject grades and notes. */
  canWrite?: boolean;
  /** Parent view: own child only, no back-to-list, reports studio,
   *  add-note form or audit actor emails. */
  isParent?: boolean;
  /** Prediction horizon for explanation + what-if simulation. */
  horizon?: HorizonType;
}

type TabKey = "overview" | "grades" | "archive" | "interventions" | "activity";

const TABS: { key: TabKey; label: string; icon: ReactNode }[] = [
  { key: "overview", label: "نظرة عامة", icon: <LayoutDashboard className="h-5 w-5" /> },
  { key: "grades", label: "الدرجات والحضور", icon: <BookOpenCheck className="h-5 w-5" /> },
  { key: "archive", label: "التقارير والأرشيف", icon: <Archive className="h-5 w-5" /> },
  { key: "interventions", label: "التدخلات", icon: <ClipboardList className="h-5 w-5" /> },
  { key: "activity", label: "النشاط والملاحظات", icon: <Activity className="h-5 w-5" /> },
];

function riskColor(level: unknown, percent: number): string {
  if (isRiskLevel(level, "High") || percent >= 65) return "#e11d48";
  if (isRiskLevel(level, "Medium") || percent >= 35) return "#f59e0b";
  return "#059669";
}

function riskTone(level: unknown): Tone {
  if (isRiskLevel(level, "High")) return "rose";
  if (isRiskLevel(level, "Medium")) return "amber";
  return "mint";
}

function gradeBarClass(pct: number): string {
  if (pct >= 85) return "bg-teal-600";
  if (pct >= 65) return "bg-emerald-500";
  if (pct >= 50) return "bg-amber-500";
  return "bg-rose-500";
}

function parseTime(value: string | null | undefined, month?: string): number {
  if (value) {
    const t = new Date(value).getTime();
    if (!Number.isNaN(t)) return t;
  }
  if (month && /^\d{4}-\d{2}/.test(month)) {
    const t = new Date(`${month.slice(0, 7)}-01T00:00:00`).getTime();
    if (!Number.isNaN(t)) return t;
  }
  return 0;
}

const isEmailLike = (v: string | null | undefined): boolean =>
  Boolean(v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()));

/** Animated semicircular SVG risk gauge (transform/opacity + dashoffset). */
function RiskGauge({ percent, level }: { percent: number; level: unknown }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setShown(percent));
    return () => window.cancelAnimationFrame(id);
  }, [percent]);
  const r = 82;
  const len = Math.PI * r;
  const clamped = Math.max(0, Math.min(100, shown));
  const angle = -90 + (clamped / 100) * 180;
  const color = riskColor(level, percent);
  return (
    <div className="mx-auto w-full max-w-[320px]">
      <svg
        viewBox="0 0 200 122"
        className="w-full"
        role="img"
        aria-label={`مؤشر الخطورة ${percent.toFixed(1)}% — ${riskLabelAr(level, true)}`}
      >
        <path d="M18,104 A82,82 0 0 1 182,104" fill="none" stroke="var(--surface-elevated)" strokeWidth="16" strokeLinecap="round" />
        <path
          d="M18,104 A82,82 0 0 1 182,104"
          fill="none"
          stroke={color}
          strokeWidth="16"
          strokeLinecap="round"
          className="gauge-arc-pulse"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - clamped / 100)}
          style={{ transition: "stroke-dashoffset 1000ms cubic-bezier(0.22,1,0.36,1)" }}
        />
        <g
          style={{
            transform: `rotate(${angle}deg)`,
            transformOrigin: "100px 104px",
            transition: "transform 1000ms cubic-bezier(0.22,1,0.36,1)",
          }}
        >
          <line x1="100" y1="104" x2="100" y2="46" stroke="#102b55" strokeWidth="4" strokeLinecap="round" />
        </g>
        <circle cx="100" cy="104" r="8" fill="#102b55" stroke="#fff" strokeWidth="2.5" />
        <text x="18" y="120" textAnchor="middle" fontSize="11" fontWeight="700" fill="#64748b">0%</text>
        <text x="100" y="16" textAnchor="middle" fontSize="11" fontWeight="700" fill="#64748b">50%</text>
        <text x="182" y="120" textAnchor="middle" fontSize="11" fontWeight="700" fill="#64748b">100%</text>
      </svg>
      <div className="-mt-9 text-center">
        <div className="font-display text-4xl font-extrabold ltr-num" style={{ color }}>
          {percent.toFixed(1)}%
        </div>
        <div className="mt-1 flex items-center justify-center gap-1.5 text-sm font-extrabold text-[var(--text-secondary)]">
          <Gauge className="h-4 w-4" /> {riskLabelAr(level, true)}
        </div>
      </div>
    </div>
  );
}

/** Risk history: SVG bars + line, oldest at right (RTL reading order). */
function RiskHistoryChart({ archive }: { archive: StudentArchive }) {
  const points = archive.risk_history;
  if (!points.length) {
    return (
      <p className="rounded-2xl bg-[var(--surface-elevated)] px-4 py-3 text-sm font-semibold text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)]">
        لا سجل خطورة شهري في الأرشيف بعد — يظهر هنا بعد إصدار أول تقرير شهري.
      </p>
    );
  }
  const width = 640;
  const height = 230;
  const padX = 44;
  const padTop = 26;
  const padBottom = 42;
  const step = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;
  const coords = points.map((p, i) => ({
    ...p,
    x: points.length > 1 ? width - padX - i * step : width / 2,
    y: padTop + (1 - Math.max(0, Math.min(100, p.risk_percent)) / 100) * (height - padTop - padBottom),
  }));
  const barW = Math.min(44, step ? step * 0.55 : 44);
  const path = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x},${c.y}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="رسم سجل الخطورة الشهري">
      {[0, 25, 50, 75, 100].map((v) => {
        const y = padTop + (1 - v / 100) * (height - padTop - padBottom);
        return (
          <g key={v}>
            <line x1={padX - 8} x2={width - padX + 8} y1={y} y2={y} stroke="var(--border-hairline)" strokeWidth="1" />
            <text x={width - padX + 14} y={y + 4} fontSize="12" fill="#64748b">{v}%</text>
          </g>
        );
      })}
      {coords.map((c, i) => (
        <rect
          key={`bar-${c.month}-${i}`}
          x={c.x - barW / 2}
          y={c.y}
          width={barW}
          height={height - padBottom - c.y}
          rx="7"
          fill={riskColor(c.risk_level, c.risk_percent)}
          opacity="0.28"
          className="chart-bar-grow"
          style={{ animationDelay: `${i * 90}ms` }}
        />
      ))}
      {coords.length > 1 && (
        <path d={path} fill="none" stroke="#102b55" strokeWidth="3" strokeLinecap="round" pathLength={1} className="chart-line-draw" />
      )}
      {coords.map((c, i) => (
        <g key={`pt-${c.month}-${i}`}>
          <circle cx={c.x} cy={c.y} r="5.5" fill={riskColor(c.risk_level, c.risk_percent)} stroke="#fff" strokeWidth="2" />
          <text x={c.x} y={c.y - 12} textAnchor="middle" fontSize="13" fontWeight="800" fill="#102b55">
            {c.risk_percent.toFixed(0)}%
          </text>
          <text x={c.x} y={height - 14} textAnchor="middle" fontSize="12" fill="#64748b">
            {monthLabelAr(c.month)}
          </text>
        </g>
      ))}
    </svg>
  );
}

function ArchiveGate({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="editorial-card space-y-3 p-6" aria-label="جارٍ تحميل الأرشيف">
        <p className="flex items-center gap-2 text-base font-extrabold">
          <Loader2 className="h-5 w-5 animate-spin text-teal-600" /> جارٍ تحميل أرشيف الطالب…
        </p>
        <div className="skeleton h-16" />
        <div className="skeleton h-16" />
        <div className="skeleton h-16" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="editorial-card p-6 text-center">
        <span className="mx-auto mb-3 flex w-fit">
          <IconBadge icon={<TriangleAlert />} tone="amber" size="lg" />
        </span>
        <p className="text-lg font-extrabold">تعذر تحميل الأرشيف</p>
        <p className="mt-2 text-base font-semibold text-[var(--text-secondary)]">{error}</p>
        <button type="button" onClick={onRetry} className="btn-primary mt-4 px-5 py-2.5 text-sm font-extrabold">
          <RefreshCw className="h-4 w-4" /> إعادة المحاولة
        </button>
      </div>
    );
  }
  return <>{children}</>;
}

function SectionErrors({ archive, keys }: { archive: StudentArchive; keys: string[] }) {
  const msgs = Object.entries(archive.errors)
    .filter(([k]) => keys.some((key) => k.toLowerCase().includes(key)))
    .map(([, v]) => v);
  if (!msgs.length) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
      <span>{msgs.join(" · ")}</span>
    </div>
  );
}

function EmptyNote({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-[var(--surface-elevated)] px-4 py-3.5 ring-1 ring-[var(--border-hairline)]">
      <IconBadge icon={icon} tone="gold" />
      <p className="text-base font-semibold text-[var(--text-secondary)]">{text}</p>
    </div>
  );
}

/** Full student profile: header + executive tiles + tabbed archive
 *  (overview / grades & attendance / reports archive / interventions /
 *  activity & notes). Archive loads on mount; RBAC is server-side. */
export function StudentProfilePage({
  student,
  onBack,
  onOpenPlan,
  onOpenReports,
  canWrite = true,
  isParent = false,
  horizon = "early",
}: StudentProfilePageProps) {
  const [tab, setTab] = useState<TabKey>("overview");
  const [archive, setArchive] = useState<StudentArchive | null>(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteSaved, setNoteSaved] = useState(false);

  const studentId = student?.student_id ?? "";

  const loadArchive = useCallback(async () => {
    if (!studentId) return;
    setArchiveLoading(true);
    setArchiveError(null);
    try {
      setArchive(await apiClient.getStudentArchive(studentId));
    } catch (err) {
      setArchive(null);
      setArchiveError(
        err instanceof APIClientError
          ? err.messageAr
          : "تعذر تحميل أرشيف الطالب من الخادم."
      );
    } finally {
      setArchiveLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    setTab("overview");
    setArchive(null);
    void loadArchive();
  }, [loadArchive]);

  const submitNote = async () => {
    const text = noteText.trim();
    if (!text) {
      setNoteError("اكتب نص الملاحظة أولًا.");
      return;
    }
    setNoteSaving(true);
    setNoteError(null);
    setNoteSaved(false);
    try {
      await apiClient.addStudentNote(studentId, text);
      setNoteText("");
      setNoteSaved(true);
      await loadArchive();
    } catch (err) {
      setNoteError(
        err instanceof APIClientError ? err.messageAr : "تعذر حفظ الملاحظة. حاول مرة أخرى."
      );
    } finally {
      setNoteSaving(false);
    }
  };

  const activity = useMemo(() => {
    if (!archive) return [];
    type Item = {
      key: string;
      time: number;
      dateLabel: string;
      icon: ReactNode;
      tone: Tone;
      title: string;
      text?: string;
    };
    const items: Item[] = [];
    for (const [i, r] of archive.report_sections.entries()) {
      items.push({
        key: `report-${r.month}-${i}`,
        time: parseTime(r.generated_at, r.month),
        dateLabel: r.generated_at ? formatDateTimeAr(r.generated_at) : monthLabelAr(r.month),
        icon: <FileText />,
        tone: "navy",
        title: `تقرير شهري — ${monthLabelAr(r.month)}`,
        text:
          r.risk_percent !== null
            ? `${riskLabelAr(r.risk_level, true)} (${r.risk_percent.toFixed(1)}%)${r.report_number ? ` · رقم التقرير ${r.report_number}` : ""}`
            : undefined,
      });
    }
    for (const [i, r] of archive.interventions.entries()) {
      items.push({
        key: `intervention-${r.id ?? i}`,
        time: parseTime(r.created_at),
        dateLabel: r.created_at ? formatDateTimeAr(r.created_at) : "—",
        icon: <ClipboardList />,
        tone: "teal",
        title: `تدخل: ${r.action}`,
        text: [r.result, r.status ? statusLabelAr(r.status) : null].filter(Boolean).join(" · ") || undefined,
      });
    }
    for (const [i, g] of archive.subject_grades.entries()) {
      items.push({
        key: `grade-${g.id ?? i}`,
        time: parseTime(g.created_at, g.month),
        dateLabel: g.created_at ? formatDateTimeAr(g.created_at) : monthLabelAr(g.month),
        icon: <BookOpenCheck />,
        tone: "gold",
        title: `درجة ${subjectLabelAr(g.subject)} — ${Number(g.grade_percent).toFixed(0)}%`,
        text: monthLabelAr(g.month),
      });
    }
    for (const [i, n] of archive.notes.entries()) {
      items.push({
        key: `note-${n.id ?? i}`,
        time: parseTime(n.created_at),
        dateLabel: n.created_at ? formatDateTimeAr(n.created_at) : "—",
        icon: <StickyNote />,
        tone: "violet",
        title: "ملاحظة",
        text: n.text,
      });
    }
    for (const [i, a] of archive.audit.entries()) {
      const actor =
        isParent || isEmailLike(a.actor) ? null : a.actor;
      items.push({
        key: `audit-${i}`,
        time: parseTime(a.time),
        dateLabel: a.time ? formatDateTimeAr(a.time) : "—",
        icon: <ShieldAlert />,
        tone: "amber",
        title: auditActionLabelAr(a.action),
        text: [actor, a.target].filter(Boolean).join(" · ") || undefined,
      });
    }
    return items.sort((a, b) => b.time - a.time);
  }, [archive, isParent]);

  const gradesBySubject = useMemo(() => {
    const rows = archive?.subject_grades ?? [];
    const latest = new Map<string, SubjectGradeRow>();
    for (const row of rows) {
      const prev = latest.get(row.subject);
      if (!prev || row.month >= prev.month) latest.set(row.subject, row);
    }
    return [...latest.values()].sort((a, b) => b.grade_percent - a.grade_percent);
  }, [archive]);

  const gradesByMonth = useMemo(() => {
    const rows = archive?.subject_grades ?? [];
    const byMonth = new Map<string, number[]>();
    for (const row of rows) {
      if (!row.month) continue;
      byMonth.set(row.month, [...(byMonth.get(row.month) ?? []), row.grade_percent]);
    }
    return [...byMonth.entries()]
      .map(([month, vals]) => ({
        month,
        avg: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
        count: vals.length,
      }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [archive]);

  if (!student) {
    return (
      <div className="editorial-card p-10 text-center">
        <span className="mx-auto mb-3 flex w-fit">
          <IconBadge icon={<LayoutDashboard />} tone="gold" size="lg" />
        </span>
        <p className="text-base font-semibold text-[var(--text-secondary)]">
          لم يتم اختيار طالب بعد — افتح ملف أي طالب من قائمة الطلاب أو لوحة المؤشرات.
        </p>
        <button type="button" onClick={onBack} className="btn-primary mt-4 px-5 py-2.5 text-sm font-extrabold">
          <ArrowRight className="h-4 w-4" /> العودة إلى الطلاب
        </button>
      </div>
    );
  }

  const avg = averagePct(student);
  const delta = changeDelta(student);
  const plan = planStatus(student);
  const goalsAchieved = isRiskLevel(student.risk_level, "Low")
    ? "4/5"
    : isRiskLevel(student.risk_level, "Medium")
      ? "2/5"
      : "1/5";
  const points = [
    ...(typeof student.G1 === "number"
      ? [{ label: "الفترة الأولى", value: Math.round((student.G1 / 20) * 100) }]
      : []),
    ...(typeof student.G2 === "number"
      ? [{ label: "الفترة الثانية", value: Math.round((student.G2 / 20) * 100) }]
      : []),
  ];
  const insight =
    delta === null
      ? undefined
      : delta >= 0
        ? `تقدّم الطالب ${delta}% بين الفترتين — واصل خطة الدعم الحالية وراقب المواد الأضعف.`
        : `تراجع الطالب ${Math.abs(delta)}% بين الفترتين — يحتاج تدخلًا مبكرًا ومراجعة خطة التحسين.`;

  const absences = student.absences;
  const attendanceTone: Tone =
    absences === null || absences === undefined
      ? "gold"
      : absences <= 4
        ? "mint"
        : absences <= 10
          ? "amber"
          : "rose";
  const attendanceLabel =
    absences === null || absences === undefined
      ? "غير مسجل"
      : absences <= 4
        ? "حضور منتظم"
        : absences <= 10
          ? "غياب يحتاج متابعة"
          : "غياب مرتفع — تدخل عاجل";

  const timeline = [
    {
      icon: <BellRing />,
      tone: "amber" as Tone,
      title: "أول مؤشر خطورة",
      text: `رُصدت خطورة ${riskLabelAr(student.risk_level)} (${student.risk_percent.toFixed(1)}%) في مادة ${subjectLabelAr(student.subject)}`,
    },
    {
      icon: <ClipboardList />,
      tone: "teal" as Tone,
      title: `إنشاء خطة التحسين — ${plan.label}`,
      text: student.suggested_next_step || "خطة تدخل 3 أسابيع مولّدة من النظام بانتظار اعتماد المرشد",
    },
    {
      icon: <CalendarClock />,
      tone: "violet" as Tone,
      title: "متابعات مجدولة",
      text: "مراجعة معلم أسبوعية + قياس تقدم + متابعة مرشد",
    },
    {
      icon: <TrendingUp />,
      tone: (delta !== null && delta >= 0 ? "mint" : "navy") as Tone,
      title: "تغيّر الدرجات",
      text:
        delta === null
          ? `درجة الفترة الأولى ${student.G1 ?? "—"} — بانتظار قياس الفترة الثانية للمقارنة`
          : `من درجة الفترة الأولى ${student.G1} إلى درجة الفترة الثانية ${student.G2} (${delta >= 0 ? "+" : ""}${delta}%)`,
    },
    {
      icon: <Flag />,
      tone: "gold" as Tone,
      title: "نتيجة الخطة",
      text: "تُقيَّم نهاية الشهر عند إعادة قياس الخطورة وإصدار التقرير الشهري",
    },
  ];

  const tabCounts: Partial<Record<TabKey, number>> = archive
    ? {
        grades: archive.subject_grades.length,
        archive: archive.report_sections.length,
        interventions: archive.interventions.length,
        activity: activity.length,
      }
    : {};

  const archiveGate = (children: ReactNode) => (
    <ArchiveGate loading={archiveLoading} error={archiveError} onRetry={() => void loadArchive()}>
      {archive ? children : null}
    </ArchiveGate>
  );

  return (
    <div className="space-y-6" data-tour="profile">
      {!isParent && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-base font-extrabold text-navy-900 hover:text-teal-700"
        >
          <ArrowRight className="h-5 w-5" /> العودة إلى قائمة الطلاب
        </button>
      )}

      {/* Header card */}
      <section className="editorial-card overflow-hidden">
        <div className="flex flex-col gap-4 bg-gradient-to-l from-navy-900 via-navy-800 to-teal-600 p-6 text-white sm:flex-row sm:items-center">
          <StudentAvatar student={student} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-2xl font-extrabold">{studentName(student)}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-base text-slate-200">
              <span className="ltr-num font-bold">{student.student_id}</span>
              <span>· الفصل {classLabelAr(studentClass(student))}</span>
              <span>· {subjectLabelAr(student.subject)}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <RiskBadge level={student.risk_level} percent={student.risk_percent} />
              <StatusPill tone={plan.tone}>خطة التحسين: {plan.label}</StatusPill>
              <StatusPill tone="slate">المعدل {avg !== null ? `${avg}%` : "—"}</StatusPill>
              <StatusPill tone="slate">
                التحسّن {delta !== null ? `${delta >= 0 ? "+" : ""}${delta}%` : "—"} · أهداف الخطة {goalsAchieved}
              </StatusPill>
              {archive && (
                <StatusPill tone="lavender">
                  <Archive className="h-4 w-4" /> الأرشيف: {archive.report_sections.length} تقريرًا ·{" "}
                  {archive.interventions.length} تدخلًا · {archive.notes.length} ملاحظة
                </StatusPill>
              )}
            </div>
            <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-slate-200">
              الخطوة التالية: {student.suggested_next_step || "مراجعة المرشد الطلابي وخطة تدخل 3 أسابيع."}
              {" "}مؤشر الخطورة أداة إنذار مبكر مساندة للقرار، وليست حكمًا نهائيًا.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenPlan(student)}
              className="btn-primary px-4 py-2.5 text-sm font-extrabold"
            >
              <ClipboardList className="h-4 w-4" /> خطة التحسين
            </button>
            {!isParent && (
              <button
                type="button"
                onClick={onOpenReports}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-btn border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-white/20"
              >
                <FileText className="h-4 w-4" /> التقارير
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div
        className="editorial-card flex gap-1.5 overflow-x-auto p-2"
        role="tablist"
        aria-label="أقسام ملف الطالب"
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex min-h-[52px] shrink-0 items-center gap-2 rounded-btn px-4 text-base font-extrabold transition ${
              tab === t.key
                ? "bg-navy-900 text-white shadow-glow"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            {t.icon}
            {t.label}
            {typeof tabCounts[t.key] === "number" && (
              <span
                className={`rounded-full px-2 py-0.5 text-[13px] font-extrabold ltr-num ${
                  tab === t.key ? "bg-white/20 text-white" : "bg-[var(--surface-elevated)]"
                }`}
              >
                {tabCounts[t.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="anim-rise space-y-6" role="tabpanel">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="editorial-card p-5">
              <SectionHead icon={<Gauge />} title="مؤشر الخطورة" tone={riskTone(student.risk_level)} />
              <RiskGauge percent={student.risk_percent} level={student.risk_level} />
            </section>

            <section className="editorial-card p-5">
              <SectionHead icon={<CalendarCheck2 />} title="الحضور والغياب" tone={attendanceTone} />
              <div className="grid grid-cols-2 gap-3">
                <StatTile
                  value={absences !== null && absences !== undefined ? String(absences) : "—"}
                  label={`أيام الغياب · ${attendanceLabel}`}
                  tone={attendanceTone}
                  pct={absences ? Math.min(100, absences * 4) : 0}
                />
                <StatTile
                  value={student.failures !== null && student.failures !== undefined ? String(student.failures) : "—"}
                  label="مرات الرسوب السابقة"
                  tone="gold"
                  pct={student.failures ? Math.min(100, student.failures * 25) : 0}
                />
              </div>
              <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]">
                <CalendarX2 className="h-4 w-4 shrink-0 text-teal-600" />
                {student.studytime !== null && student.studytime !== undefined
                  ? `وقت المذاكرة الأسبوعي: المستوى ${student.studytime} من 4`
                  : "وقت المذاكرة الأسبوعي غير مسجل بعد."}
              </p>
            </section>

            <section className="editorial-card p-5">
              <SectionHead icon={<Archive />} title="أرشيف الطالب" tone="violet" />
              {archiveLoading ? (
                <p className="flex items-center gap-2 text-base font-bold text-[var(--text-secondary)]">
                  <Loader2 className="h-5 w-5 animate-spin text-teal-600" /> جارٍ تحميل الأرشيف…
                </p>
              ) : archiveError ? (
                <div>
                  <p className="flex items-start gap-2 text-base font-semibold text-amber-800">
                    <TriangleAlert className="mt-1 h-5 w-5 shrink-0" /> {archiveError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadArchive()}
                    className="btn-primary mt-3 px-4 py-2 text-sm font-extrabold"
                  >
                    <RefreshCw className="h-4 w-4" /> إعادة المحاولة
                  </button>
                </div>
              ) : archive ? (
                <div className="grid grid-cols-2 gap-3">
                  <StatTile value={String(archive.report_sections.length)} label="تقارير شهرية" tone="navy" />
                  <StatTile value={String(archive.interventions.length)} label="تدخلات" tone="teal" />
                  <StatTile value={String(archive.subject_grades.length)} label="درجات مواد" tone="gold" />
                  <StatTile value={String(archive.notes.length)} label="ملاحظات" tone="violet" />
                </div>
              ) : null}
            </section>
          </div>

          <details className="editorial-card p-5">
            <summary className="cursor-pointer text-base font-extrabold">التقدم وعوامل الخطر والخط الزمني</summary>
            <div className="mt-5 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section>
              <SectionHead icon={<TrendingUp />} title="التقدم عبر الفترات" tone="teal" />
              <ProgressChart points={points} insight={insight} />
              <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
                {[
                  ["درجة الفترة الأولى", student.G1 ?? "—"],
                  ["درجة الفترة الثانية", student.G2 ?? "—"],
                  ["الغياب", student.absences ?? "—"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-[var(--surface-elevated)] p-3 ring-1 ring-[var(--border-hairline)]">
                    <dt className="text-[13px] font-bold text-[var(--text-secondary)]">{label}</dt>
                    <dd className="text-lg font-extrabold ltr-num">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section>
              <SectionHead icon={<Target />} title="تحليل عوامل الخطر" tone="violet" />
              {student.top_drivers?.length ? (
                <ul className="space-y-2.5">
                  {student.top_drivers.slice(0, 5).map((driver) => (
                    <li
                      key={driver.feature}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface-elevated)] px-4 py-3 ring-1 ring-[var(--border-hairline)]"
                    >
                      <span className="flex items-center gap-2 text-base font-semibold">
                        <Target className="h-4 w-4 text-teal-600" /> {driver.label_ar}
                      </span>
                      <StatusPill tone={driver.direction === "protective" ? "mint" : "rose"}>
                        {driver.direction === "protective" ? "عامل حماية" : "يرفع الخطورة"}
                      </StatusPill>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-base font-semibold leading-relaxed text-[var(--text-secondary)]">
                  {student.top_risk_drivers || "لا توجد عوامل مفصلة لهذا الطالب بعد."}
                </p>
              )}
              <div className="mt-4 rounded-2xl bg-[#eef0fe] px-4 py-3 ring-1 ring-indigo-200">
                <p className="flex items-center gap-2 text-sm font-extrabold text-indigo-900">
                  <Flag className="h-4 w-4" /> الخطوة التالية المقترحة
                </p>
                <p className="mt-1 text-base font-semibold leading-relaxed text-indigo-900">
                  {student.suggested_next_step || "مراجعة المرشد الطلابي وخطة تدخل 3 أسابيع."}
                </p>
              </div>
            </section>
          </div>

          {!isParent && <StudentExplainWhatIf student={student} horizon={horizon} />}

          <section>
            <SectionHead icon={<History />} title="الخط الزمني لنجاح الطالب" tone="teal" />
            <Timeline steps={timeline} />
          </section>
            </div>
          </details>
        </div>
      )}

      {tab === "grades" && (
        <div className="anim-rise space-y-6" role="tabpanel">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SubjectGrades studentId={student.student_id} canWrite={canWrite && !isParent} />
            <section className="editorial-card p-5">
              <SectionHead icon={<CalendarCheck2 />} title="الحضور والغياب" tone={attendanceTone} />
              <div className="grid grid-cols-2 gap-3">
                <StatTile
                  value={absences !== null && absences !== undefined ? String(absences) : "—"}
                  label={`أيام الغياب · ${attendanceLabel}`}
                  tone={attendanceTone}
                  pct={absences ? Math.min(100, absences * 4) : 0}
                />
                <StatTile
                  value={avg !== null ? `${avg}%` : "—"}
                  label="المعدل العام (الفترتان)"
                  tone="teal"
                  pct={avg ?? 0}
                />
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
                {[
                  ["الفترة الأولى", student.G1 ?? "—"],
                  ["الفترة الثانية", student.G2 ?? "—"],
                  ["الرسوب السابق", student.failures ?? "—"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-[var(--surface-elevated)] p-3 ring-1 ring-[var(--border-hairline)]">
                    <dt className="text-[13px] font-bold text-[var(--text-secondary)]">{label}</dt>
                    <dd className="text-lg font-extrabold ltr-num">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          <details className="editorial-card p-5">
            <summary className="cursor-pointer text-base font-extrabold">درجات المواد من الأرشيف</summary>
            <div className="mt-5">
          {archiveGate(
            archive && (
              <section className="space-y-5">
                <SectionHead
                  icon={<BarChart3 />}
                  title="درجات المواد من الأرشيف"
                  sub={`${archive.subject_grades.length} درجة مسجلة`}
                  tone="gold"
                />
                <SectionErrors archive={archive} keys={["grade", "subject"]} />
                {archive.subject_grades.length === 0 ? (
                  <EmptyNote icon={<BookOpenCheck />} text="لا درجات مواد في أرشيف هذا الطالب بعد." />
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <div>
                        <h4 className="mb-3 flex items-center gap-2 text-base font-extrabold">
                          <BookOpenCheck className="h-5 w-5 text-teal-600" /> أحدث درجة لكل مادة
                        </h4>
                        <ul className="space-y-3">
                          {gradesBySubject.map((row) => (
                            <li key={row.subject}>
                              <div className="mb-1 flex items-center justify-between gap-3 text-base">
                                <span className="font-extrabold">
                                  {subjectLabelAr(row.subject)}
                                  <span className="ms-2 text-sm font-semibold text-[var(--text-secondary)]">
                                    {monthLabelAr(row.month)}
                                  </span>
                                </span>
                                <span className="font-extrabold ltr-num">
                                  {Number(row.grade_percent).toFixed(0)}%
                                </span>
                              </div>
                              <div className="h-3 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                                <div
                                  className={`risk-bar-fill h-full rounded-full ${gradeBarClass(row.grade_percent)}`}
                                  style={{ width: `${Math.max(0, Math.min(100, row.grade_percent))}%` }}
                                />
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="mb-3 flex items-center gap-2 text-base font-extrabold">
                          <TrendingUp className="h-5 w-5 text-teal-600" /> متوسط الدرجات شهريًا
                        </h4>
                        {gradesByMonth.length === 0 ? (
                          <EmptyNote icon={<BarChart3 />} text="لا شهور مسجلة للدرجات بعد." />
                        ) : (
                          <div className="flex h-44 items-end gap-3" dir="rtl">
                            {gradesByMonth.map((m, i) => (
                              <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                                <span className="text-sm font-extrabold ltr-num">{m.avg}%</span>
                                <div
                                  className={`chart-bar-grow w-full max-w-[52px] rounded-t-xl ${gradeBarClass(m.avg)}`}
                                  style={{
                                    height: `${Math.max(6, (m.avg / 100) * 112)}px`,
                                    animationDelay: `${i * 90}ms`,
                                  }}
                                  role="img"
                                  aria-label={`${monthLabelAr(m.month)}: متوسط ${m.avg}% من ${m.count} مادة`}
                                />
                                <span className="text-center text-[13px] font-bold leading-tight text-[var(--text-secondary)]">
                                  {monthLabelAr(m.month)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-2xl ring-1 ring-[var(--border-hairline)]">
                      <table className="w-full min-w-[560px] text-right">
                        <thead>
                          <tr className="bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
                            <th className="px-4 py-3">المادة</th>
                            <th className="px-4 py-3">الشهر</th>
                            <th className="px-4 py-3">الدرجة</th>
                            <th className="px-4 py-3">ملاحظة المعلم</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...archive.subject_grades]
                            .sort((a, b) => b.month.localeCompare(a.month))
                            .map((row, i) => (
                              <tr key={row.id ?? `${row.subject}-${row.month}-${i}`} className="border-t border-[var(--border-hairline)]">
                                <td className="px-4 py-3 font-extrabold">{subjectLabelAr(row.subject)}</td>
                                <td className="px-4 py-3 font-semibold">{monthLabelAr(row.month)}</td>
                                <td className="px-4 py-3 font-extrabold ltr-num">
                                  {Number(row.grade_percent).toFixed(0)}%
                                </td>
                                <td className="px-4 py-3 font-semibold text-[var(--text-secondary)]">
                                  {row.teacher_notes || "—"}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            )
          )}
            </div>
          </details>
        </div>
      )}

      {tab === "archive" &&
        archiveGate(
          archive && (
            <div className="anim-rise space-y-6" role="tabpanel">
              <details className="editorial-card p-5">
                <summary className="cursor-pointer text-base font-extrabold">أعداد الأرشيف وسجل الخطورة الشهري</summary>
                <div className="mt-5 space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatTile value={String(archive.report_sections.length)} label="تقارير شهرية" tone="navy" />
                <StatTile value={String(archive.risk_history.length)} label="قياسات خطورة" tone="rose" />
                <StatTile value={String(archive.interventions.length)} label="تدخلات ومهام" tone="teal" />
                <StatTile value={String(archive.notes.length)} label="ملاحظات" tone="violet" />
              </div>
              <SectionErrors archive={archive} keys={["report", "archive", "risk"]} />

              <section>
                <SectionHead icon={<Gauge />} title="سجل الخطورة الشهري" tone="rose" />
                <RiskHistoryChart archive={archive} />
              </section>
                </div>
              </details>

              <section className="editorial-card space-y-4 p-5">
                <SectionHead
                  icon={<FileText />}
                  title="التقارير الشهرية"
                  sub={`${archive.report_sections.length} تقريرًا في الأرشيف`}
                  tone="navy"
                />
                {archive.report_sections.length === 0 ? (
                  <EmptyNote icon={<Archive />} text="لا تقارير شهرية في أرشيف هذا الطالب بعد." />
                ) : (
                  archive.report_sections.map((report, i) => (
                    <Accordion
                      key={`${report.month}-${i}`}
                      icon={<FileText />}
                      tone={riskTone(report.risk_level)}
                      defaultOpen={i === 0}
                      title={`${monthLabelAr(report.month)}${
                        report.risk_percent !== null
                          ? ` — ${riskLabelAr(report.risk_level, true)} (${report.risk_percent.toFixed(1)}%)`
                          : ""
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {report.risk_percent !== null && (
                          <RiskBadge level={report.risk_level ?? ""} percent={report.risk_percent} />
                        )}
                        <StatusPill tone="slate">
                          <CalendarClock className="h-4 w-4" />
                          {report.generated_at
                            ? formatDateTimeAr(report.generated_at)
                            : monthLabelAr(report.month)}
                        </StatusPill>
                        {report.report_number && (
                          <StatusPill tone="lavender">رقم التقرير {report.report_number}</StatusPill>
                        )}
                      </div>
                      {report.report_text ? (
                        <div className="whitespace-pre-wrap rounded-2xl bg-[var(--surface-elevated)] p-4 text-base font-semibold leading-loose text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)]">
                          {report.report_text}
                        </div>
                      ) : (
                        <p className="text-base font-semibold">لا نص تقرير محفوظ لهذا الشهر.</p>
                      )}
                      <div className="flex flex-wrap gap-2.5">
                        {report.pdf_url && (
                          <a
                            href={report.pdf_url}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-primary px-4 py-2.5 text-sm font-extrabold"
                          >
                            <FileDown className="h-4 w-4" /> فتح تقرير PDF
                          </a>
                        )}
                        {report.report_text && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadTextFile(
                                report.report_text,
                                `sanad-${student.student_id}-${report.month || "report"}.txt`,
                                "text/plain;charset=utf-8"
                              )
                            }
                            className="inline-flex min-h-[48px] items-center gap-2 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 text-sm font-extrabold transition hover:border-teal-600 hover:text-teal-700"
                          >
                            <Download className="h-4 w-4" /> تنزيل نص التقرير
                          </button>
                        )}
                      </div>
                    </Accordion>
                  ))
                )}
              </section>
            </div>
          )
        )}

      {tab === "interventions" && (
        <div className="anim-rise space-y-6" role="tabpanel">
          <InterventionLog studentId={student.student_id} canWrite={canWrite && !isParent} />
          <details className="editorial-card p-5">
            <summary className="cursor-pointer text-base font-extrabold">التدخلات والمهام من الأرشيف</summary>
            <div className="mt-5">
          {archiveGate(
            archive && (
              <section className="space-y-4">
                <SectionHead
                  icon={<Archive />}
                  title="التدخلات والمهام من الأرشيف"
                  sub={`${archive.interventions.length} عنصرًا`}
                  tone="teal"
                />
                <SectionErrors archive={archive} keys={["intervention", "task"]} />
                {archive.interventions.length === 0 ? (
                  <EmptyNote icon={<ClipboardList />} text="لا تدخلات أو مهام في أرشيف هذا الطالب بعد." />
                ) : (
                  <ul className="space-y-2.5">
                    {archive.interventions.map((row, i) => (
                      <li
                        key={row.id ?? i}
                        className="anim-rise rounded-2xl bg-[var(--surface-elevated)] px-4 py-3.5 ring-1 ring-[var(--border-hairline)]"
                        style={{ animationDelay: `${Math.min(i, 10) * 60}ms` }}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <IconBadge icon={<ClipboardList />} tone="teal" />
                          <span className="min-w-0 flex-1 text-base font-extrabold">{row.action}</span>
                          {row.status && (
                            <StatusPill tone="lavender">{statusLabelAr(row.status)}</StatusPill>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-[var(--text-secondary)]">
                          {row.created_at && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarClock className="h-4 w-4" /> {formatDateAr(row.created_at)}
                            </span>
                          )}
                          {row.due_date && (
                            <span className="inline-flex items-center gap-1">
                              <Flag className="h-4 w-4" /> الاستحقاق: {formatDateAr(row.due_date)}
                            </span>
                          )}
                          {row.created_by && !isParent && !isEmailLike(row.created_by) && (
                            <span>{row.created_by}</span>
                          )}
                        </div>
                        {row.result && (
                          <p className="mt-1.5 text-base font-semibold leading-relaxed text-[var(--text-secondary)]">
                            <span className="font-extrabold text-teal-700">النتيجة: </span>
                            {row.result}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          )}
            </div>
          </details>
        </div>
      )}

      {tab === "activity" &&
        archiveGate(
          archive && (
            <div className="anim-rise space-y-6" role="tabpanel">
              <section className="editorial-card p-5">
                <SectionHead
                  icon={<Activity />}
                  title="الخط الزمني للنشاط"
                  sub={`${activity.length} حدثًا من الأرشيف`}
                  tone="amber"
                />
                <SectionErrors archive={archive} keys={["audit", "activity", "note"]} />
                {activity.length === 0 ? (
                  <EmptyNote icon={<History />} text="لا نشاط مسجل في أرشيف هذا الطالب بعد." />
                ) : (
                  <ol className="relative space-y-4 before:absolute before:bottom-3 before:right-[21px] before:top-3 before:w-0.5 before:bg-gradient-to-b before:from-teal-600 before:via-[#2867c7] before:to-gold-400">
                    {activity.map((item, i) => (
                      <li
                        key={item.key}
                        className="anim-rise relative flex items-start gap-3.5"
                        style={{ animationDelay: `${Math.min(i, 12) * 60}ms` }}
                      >
                        <span className="relative z-[1]">
                          <IconBadge icon={item.icon} tone={item.tone} />
                        </span>
                        <span className="min-w-0 pt-1">
                          <span className="block text-base font-extrabold leading-snug">{item.title}</span>
                          {item.text && (
                            <span className="block text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
                              {item.text}
                            </span>
                          )}
                          <span className="mt-0.5 flex items-center gap-1 text-[13px] font-bold text-[var(--text-muted)]">
                            <CalendarClock className="h-3.5 w-3.5" /> {item.dateLabel}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <details className="editorial-card p-5">
                <summary className="cursor-pointer text-base font-extrabold">
                  الملاحظات ({archive.notes.length}) وإضافة ملاحظة
                </summary>
              <section className="mt-5 space-y-4">
                <SectionHead
                  icon={<NotebookPen />}
                  title="الملاحظات"
                  sub={`${archive.notes.length} ملاحظة`}
                  tone="violet"
                />
                {archive.notes.length === 0 ? (
                  <EmptyNote icon={<StickyNote />} text="لا ملاحظات مسجلة لهذا الطالب بعد." />
                ) : (
                  <ul className="space-y-2.5">
                    {[...archive.notes]
                      .sort((a, b) => parseTime(b.created_at) - parseTime(a.created_at))
                      .map((note, i) => (
                        <li
                          key={note.id ?? i}
                          className="anim-rise rounded-2xl bg-[var(--surface-elevated)] px-4 py-3.5 ring-1 ring-[var(--border-hairline)]"
                          style={{ animationDelay: `${Math.min(i, 10) * 60}ms` }}
                        >
                          <p className="flex items-start gap-2.5 text-base font-semibold leading-relaxed">
                            <StickyNote className="mt-1 h-5 w-5 shrink-0 text-ai-600" />
                            <span className="whitespace-pre-wrap">{note.text}</span>
                          </p>
                          <p className="mt-2 flex flex-wrap gap-x-3 text-sm font-bold text-[var(--text-secondary)]">
                            {note.created_at && (
                              <span className="inline-flex items-center gap-1">
                                <CalendarClock className="h-4 w-4" /> {formatDateTimeAr(note.created_at)}
                              </span>
                            )}
                            {note.created_by && !isParent && !isEmailLike(note.created_by) && (
                              <span>{note.created_by}</span>
                            )}
                          </p>
                        </li>
                      ))}
                  </ul>
                )}

                {canWrite && !isParent && (
                  <form
                    className="space-y-2.5 border-t border-dashed border-[var(--border-hairline)] pt-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submitNote();
                    }}
                  >
                    <label
                      htmlFor="student-note-text"
                      className="flex items-center gap-2 text-base font-extrabold"
                    >
                      <NotebookPen className="h-5 w-5 text-teal-600" /> إضافة ملاحظة
                    </label>
                    <textarea
                      id="student-note-text"
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      rows={3}
                      placeholder="اكتب ملاحظة المتابعة — مثال: تواصل مع ولي الأمر، تحسّن الحضور هذا الأسبوع…"
                      className="w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3.5 py-3 text-base outline-none transition focus:border-teal-600"
                    />
                    {noteError && (
                      <p role="alert" className="flex items-center gap-2 text-sm font-bold text-rose-700">
                        <TriangleAlert className="h-4 w-4" /> {noteError}
                      </p>
                    )}
                    {noteSaved && !noteError && (
                      <p className="flex items-center gap-2 text-sm font-bold text-teal-700">
                        <CalendarCheck2 className="h-4 w-4" /> حُفظت الملاحظة وحُدّث الأرشيف.
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={noteSaving}
                      className="btn-primary px-5 py-2.5 text-sm font-extrabold disabled:opacity-60"
                    >
                      {noteSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                      {noteSaving ? "جارٍ الحفظ…" : "حفظ الملاحظة"}
                    </button>
                  </form>
                )}
              </section>
              </details>
            </div>
          )
        )}
    </div>
  );
}
