import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  Minus,
} from "lucide-react";
import { RiskBadge } from "./RiskBadge";
import { classLabelAr, isRiskLevel, subjectLabelAr } from "../lib/arabic";
import type { CohortStudentItem } from "../types/api";

/* ChatGPT visual widgets, implemented literally:
   KPI cards (pill badge top-left, icon in pale teal rounded square top-right,
   large bold navy number, muted label, progress bar), executive-summary 2x2
   pastel tiles, Sanad Success Center, student table with photo+name. */

export function studentName(st: CohortStudentItem): string {
  const raw = st.raw_payload ?? {};
  const name = String(raw["الاسم"] ?? raw["name"] ?? "").trim();
  return name || st.student_id;
}

export function studentClass(st: CohortStudentItem): string {
  const raw = st.raw_payload ?? {};
  return String(raw["الفصل"] ?? raw["class_name"] ?? "").trim() || "—";
}

export function studentPhoto(st: CohortStudentItem): string {
  const raw = st.raw_payload ?? {};
  return String(raw["صورة_الطالب"] ?? raw["photo_url"] ?? "").trim();
}

export function initialsOf(name: string, fallback: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length && !/^STU-/i.test(words[0])) {
    return words.slice(0, 2).map((w) => w[0]).join("");
  }
  return fallback.replace(/^STU-/i, "").slice(0, 2) || "ط";
}

export function StudentAvatar({
  student,
  size = "md",
}: {
  student: CohortStudentItem;
  size?: "sm" | "md" | "lg";
}) {
  const photo = studentPhoto(student);
  const dims =
    size === "lg" ? "h-20 w-20 text-2xl rounded-2xl" : size === "sm" ? "h-9 w-9 text-xs rounded-xl" : "h-11 w-11 text-sm rounded-xl";
  if (/^https:\/\//.test(photo)) {
    return (
      <img
        src={photo}
        alt=""
        className={`${dims} shrink-0 object-cover ring-1 ring-[#e5eaf1]`}
        loading="lazy"
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`${dims} flex shrink-0 items-center justify-center bg-gradient-to-br from-navy-900 to-teal-600 font-extrabold text-white shadow-card`}
    >
      {initialsOf(studentName(student), student.student_id)}
    </span>
  );
}

type PillTone = "mint" | "amber" | "rose" | "lavender" | "slate";
const PILL_TONES: Record<PillTone, string> = {
  mint: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
  lavender: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function StatusPill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${PILL_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export interface KpiCardData {
  label: string;
  value: string;
  badge: string;
  badgeTone: PillTone;
  icon: ReactNode;
  progressPct: number;
  barClass: string;
  hint?: string;
}

/** Literal widget: white 16px card, pill top-left, pale-teal icon square
 *  top-right (RTL start), big navy number, muted label, progress bar. */
export function KpiCard({ label, value, badge, badgeTone, icon, progressPct, barClass, hint }: KpiCardData) {
  return (
    <div className="editorial-card p-5">
      <div className="flex items-start justify-between">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
          {icon}
        </span>
        <StatusPill tone={badgeTone}>{badge}</StatusPill>
      </div>
      <div className="mt-4 text-3xl font-extrabold text-navy-900 ltr-num dark:text-zinc-50">
        {value}
      </div>
      <div className="mt-1 text-sm text-[#64748b]">{label}</div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`risk-bar-fill h-full rounded-full ${barClass}`}
          style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
        />
      </div>
      {hint && <div className="mt-2 text-[11px] text-[#64748b]">{hint}</div>}
    </div>
  );
}

export interface ExecTile {
  value: string;
  label: string;
  tone: "blue" | "mint" | "cream" | "lavender";
}
const TILE_TONES: Record<ExecTile["tone"], string> = {
  blue: "bg-[#eaf1fb] text-navy-900",
  mint: "bg-[#e6f7f1] text-emerald-900",
  cream: "bg-[#fdf3e0] text-amber-900",
  lavender: "bg-[#eef0fe] text-indigo-900",
};

/** Executive summary 2x2 pastel tiles (pale blue / mint / cream / lavender). */
export function ExecutiveTiles({ tiles }: { tiles: ExecTile[] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {tiles.slice(0, 4).map((tile) => (
        <div key={tile.label} className={`rounded-2xl p-4 ${TILE_TONES[tile.tone]}`}>
          <div className="text-2xl font-extrabold ltr-num">{tile.value}</div>
          <div className="mt-1 text-xs font-semibold opacity-70">{tile.label}</div>
        </div>
      ))}
    </div>
  );
}

export function averagePct(st: CohortStudentItem): number | null {
  const grades = [st.G1, st.G2].filter((g): g is number => typeof g === "number");
  if (!grades.length) return null;
  return Math.round((grades.reduce((a, b) => a + b, 0) / grades.length / 20) * 100);
}

export function changeDelta(st: CohortStudentItem): number | null {
  if (typeof st.G1 !== "number" || typeof st.G2 !== "number") return null;
  return Math.round(((st.G2 - st.G1) / 20) * 100);
}

export function planStatus(st: CohortStudentItem): { label: string; tone: PillTone } {
  if (isRiskLevel(st.risk_level, "High")) return { label: "قيد التنفيذ", tone: "amber" };
  if (isRiskLevel(st.risk_level, "Medium")) return { label: "تحتاج مراجعة", tone: "lavender" };
  return { label: "متابعة دورية", tone: "mint" };
}

/** Student table per proposal: photo+name, unique ID, class badge, average,
 *  risk pill, change arrow, plan status, action; row click = full profile. */
export function StudentTable({
  students,
  onOpenProfile,
  onOpenPlan,
}: {
  students: CohortStudentItem[];
  onOpenProfile: (st: CohortStudentItem) => void;
  onOpenPlan?: (st: CohortStudentItem) => void;
}) {
  if (!students.length) {
    return (
      <div className="rounded-card border border-dashed border-[#e5eaf1] bg-white p-8 text-center text-sm text-[#64748b]">
        لا يوجد طلاب مطابقون بعد — استورد من جداول بيانات جوجل أو أدخل بيانات طالب.
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-card border border-[#e5eaf1] bg-white shadow-card">
      <table className="w-full text-right text-[13px]">
        <thead>
          <tr className="border-b border-[#e5eaf1] bg-[#f5f7fb] text-[#64748b]">
            <th className="px-4 py-3 font-bold">الطالب</th>
            <th className="px-4 py-3 font-bold">المعرّف المميز</th>
            <th className="px-4 py-3 font-bold">الفصل</th>
            <th className="px-4 py-3 font-bold">المعدل</th>
            <th className="px-4 py-3 font-bold">مؤشر الخطورة</th>
            <th className="px-4 py-3 font-bold">التغيّر</th>
            <th className="px-4 py-3 font-bold">خطة التحسين</th>
            <th className="px-4 py-3 font-bold">الإجراء</th>
          </tr>
        </thead>
        <tbody>
          {students.map((st) => {
            const avg = averagePct(st);
            const delta = changeDelta(st);
            const plan = planStatus(st);
            return (
              <tr
                key={`${st.student_id}-${st.subject}`}
                onClick={() => onOpenProfile(st)}
                className="cursor-pointer border-b border-slate-100 transition hover:bg-teal-50/50"
              >
                <td className="px-4 py-3">
                  <span className="flex items-center gap-3">
                    <StudentAvatar student={st} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-[#172033]">
                        {studentName(st)}
                      </span>
                      <span className="block text-[11px] text-[#64748b]">{subjectLabelAr(st.subject)}</span>
                    </span>
                  </span>
                </td>
                <td className="px-4 py-3 font-semibold text-navy-900 ltr-num">{st.student_id}</td>
                <td className="px-4 py-3">
                  <StatusPill tone="slate">{classLabelAr(studentClass(st))}</StatusPill>
                </td>
                <td className="px-4 py-3 font-bold ltr-num">
                  {avg !== null ? `${avg}%` : "—"}
                </td>
                <td className="px-4 py-3">
                  <RiskBadge level={st.risk_level} percent={st.risk_percent} />
                </td>
                <td className="px-4 py-3">
                  {delta === null ? (
                    <span className="inline-flex items-center gap-1 text-[#64748b]">
                      <Minus className="h-3.5 w-3.5" /> —
                    </span>
                  ) : delta >= 0 ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 ltr-num">
                      <ArrowUpRight className="h-4 w-4" /> +{delta}%
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-bold text-rose-700 ltr-num">
                      <ArrowDownRight className="h-4 w-4" /> {delta}%
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <StatusPill tone={plan.tone}>{plan.label}</StatusPill>
                </td>
                <td className="px-4 py-3">
                  <span className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenProfile(st);
                      }}
                      className="rounded-btn bg-navy-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-600"
                    >
                      عرض الملف
                    </button>
                    {onOpenPlan && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPlan(st);
                        }}
                        className="rounded-btn border border-[#e5eaf1] bg-white px-3 py-1.5 text-xs font-bold text-navy-900 hover:border-teal-600 hover:text-teal-700"
                      >
                        الخطة
                      </button>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export interface SuccessCenterData {
  newAlerts: number;
  followupsToday: number;
  plansInProgress: number;
  reportsReady: number;
  total: number;
}

/** Sanad Success Center: 4 KPI numbers + "ماذا يحتاج النظام اليوم؟" rows
 *  with urgent / scheduled / completed pills (real counts from cohort). */
export function StudentSuccessCenter({
  data,
  onNavigate,
}: {
  data: SuccessCenterData;
  onNavigate: (tab: "students" | "plan" | "reports" | "sheets") => void;
}) {
  const kpis = [
    { icon: <BellRing className="h-5 w-5" />, value: data.newAlerts, label: "تنبيهات جديدة" },
    { icon: <CalendarClock className="h-5 w-5" />, value: data.followupsToday, label: "متابعات اليوم" },
    { icon: <ClipboardList className="h-5 w-5" />, value: data.plansInProgress, label: "خطط قيد التنفيذ" },
    { icon: <FileCheck2 className="h-5 w-5" />, value: data.reportsReady, label: "تقارير جاهزة" },
  ];
  const rows: {
    icon: ReactNode;
    title: string;
    desc: string;
    pill: string;
    tone: PillTone;
    tab: "students" | "plan" | "reports" | "sheets";
  }[] = [
    {
      icon: <AlertTriangle className="h-5 w-5 text-rose-600" />,
      title: "متابعة الطلاب",
      desc: `${data.newAlerts} طالبًا بخطورة عالية يحتاج مراجعة خطة`,
      pill: "عاجل",
      tone: "rose",
      tab: "students",
    },
    {
      icon: <FileCheck2 className="h-5 w-5 text-indigo-600" />,
      title: "التقارير الشهرية",
      desc: `${data.reportsReady} تقريرًا جاهزًا للمراجعة قبل الإرسال`,
      pill: "مجدول",
      tone: "lavender",
      tab: "reports",
    },
    {
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
      title: "مزامنة البيانات",
      desc: `آخر تحديث لبيانات ${data.total} طالبًا من جداول بيانات جوجل`,
      pill: "مكتمل",
      tone: "mint",
      tab: "sheets",
    },
  ];
  return (
    <section className="editorial-card overflow-hidden">
      <div className="flex items-center justify-between bg-navy-900 px-5 py-4 text-white">
        <div>
          <h3 className="text-base font-extrabold">مركز نجاح الطالب</h3>
          <p className="text-xs text-slate-300">ما يحتاجه النظام اليوم لمتابعة الطلاب</p>
        </div>
        <StatusPill tone="mint">مباشر</StatusPill>
      </div>
      <div className="grid grid-cols-2 gap-3 p-5 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl bg-[#f5f7fb] p-4 text-center ring-1 ring-[#e5eaf1]">
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
              {kpi.icon}
            </span>
            <div className="mt-2 text-2xl font-extrabold text-navy-900 ltr-num">{kpi.value}</div>
            <div className="text-xs font-semibold text-[#64748b]">{kpi.label}</div>
          </div>
        ))}
      </div>
      <div className="space-y-2 px-5 pb-5">
        <h4 className="text-sm font-extrabold text-navy-900">ماذا يحتاج النظام اليوم؟</h4>
        {rows.map((row) => (
          <button
            key={row.title}
            type="button"
            onClick={() => onNavigate(row.tab)}
            className="flex w-full items-center gap-3 rounded-2xl border border-[#e5eaf1] bg-white px-4 py-3 text-right transition hover:border-teal-600/50 hover:bg-teal-50/40"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f5f7fb] ring-1 ring-[#e5eaf1]">
              {row.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-[#172033]">{row.title}</span>
              <span className="block truncate text-xs text-[#64748b]">{row.desc}</span>
            </span>
            <StatusPill tone={row.tone}>{row.pill}</StatusPill>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Lightweight SVG progress line chart (no recharts dependency in project):
 *  points with % labels + mint insight callout, per proposal widget. */
export function ProgressChart({
  points,
  insight,
}: {
  points: { label: string; value: number }[];
  insight?: string;
}) {
  if (points.length < 2) {
    return (
      <div className="rounded-2xl bg-[#f5f7fb] p-4 text-sm text-[#64748b] ring-1 ring-[#e5eaf1]">
        يظهر رسم التقدم بعد توفر قياسين على الأقل (الفترة الأولى ثم الثانية، أو تقارير شهرية متتالية).
      </div>
    );
  }
  const width = 560;
  const height = 180;
  const pad = 34;
  const max = Math.max(100, ...points.map((p) => p.value));
  const coords = points.map((p, i) => ({
    x: width - pad - (i * (width - pad * 2)) / (points.length - 1),
    y: height - pad - (p.value / max) * (height - pad * 2),
    ...p,
  }));
  const path = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x},${c.y}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="رسم تقدم الطالب">
        {[0, 25, 50, 75, 100].map((v) => {
          const y = height - pad - (v / max) * (height - pad * 2);
          return (
            <g key={v}>
              <line x1={pad} x2={width - pad} y1={y} y2={y} stroke="#e5eaf1" strokeWidth="1" />
              <text x={width - pad + 6} y={y + 4} fontSize="10" fill="#64748b">{v}%</text>
            </g>
          );
        })}
        <path d={path} fill="none" stroke="#18a6a0" strokeWidth="3" strokeLinecap="round" />
        {coords.map((c) => (
          <g key={c.label}>
            <circle cx={c.x} cy={c.y} r="5" fill="#102b55" stroke="#fff" strokeWidth="2" />
            <text x={c.x} y={c.y - 12} textAnchor="middle" fontSize="12" fontWeight="700" fill="#102b55">
              {c.value}%
            </text>
            <text x={c.x} y={height - 10} textAnchor="middle" fontSize="11" fill="#64748b">
              {c.label}
            </text>
          </g>
        ))}
      </svg>
      {insight && (
        <div className="mt-2 rounded-2xl bg-[#e6f7f1] px-4 py-3 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200">
          {insight}
        </div>
      )}
    </div>
  );
}
