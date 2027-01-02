import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  CalendarX2,
  CheckCircle2,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardList,
  FilterX,
  GraduationCap,
  LayoutGrid,
  MinusCircle,
  School,
  Search,
  Table2,
  UserRoundSearch,
  Users,
} from "lucide-react";
import {
  StudentAvatar,
  StudentTable,
  averagePct,
  planStatus,
  studentClass,
  studentName,
} from "../components/widgets";
import { IconBadge } from "../components/visual";
import type { CohortStudentItem } from "../types/api";
import { classLabelAr, isRiskLevel, normalizeRiskLevel, subjectLabelAr } from "../lib/arabic";

interface StudentsPageProps {
  cohortStudents: CohortStudentItem[];
  searchQuery: string;
  onOpenProfile: (student: CohortStudentItem) => void;
  onOpenPlan?: (student: CohortStudentItem) => void;
}

type RiskFilter = "all" | "High" | "Medium" | "Low";
type SortKey = "risk_desc" | "risk_asc" | "name" | "absences" | "average";
type ViewMode = "cards" | "table";

/** Cards rendered per class group before "show more" (keeps long lists light). */
const PAGE_SIZE = 12;
const TABLE_PAGE_SIZE = 40;

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "risk_desc", label: "الأعلى خطورة أولًا" },
  { value: "risk_asc", label: "الأقل خطورة أولًا" },
  { value: "name", label: "الاسم أبجديًا" },
  { value: "absences", label: "الأكثر غيابًا" },
  { value: "average", label: "المعدل الأعلى" },
];

/* ------------------------------------------------------- class_name parsing */

type StageKey = "kindergarten" | "primary" | "middle" | "secondary" | "other";

interface ParsedClass {
  stageKey: StageKey;
  stageLabel: string;
  stageOrder: number;
  /** Overall grade 1..12 when known (for sorting), else 99. */
  gradeOrder: number;
  /** Nice class label, e.g. "الأول الثانوي · شعبة أ" / "الصف 5 · شعبة ب". */
  label: string;
  sectionOrder: number;
}

const STAGES: Record<StageKey, { label: string; order: number; accent: string; soft: string }> = {
  kindergarten: { label: "رياض الأطفال", order: 0, accent: "#c98a1b", soft: "rgba(243,181,68,.16)" },
  primary: { label: "المرحلة الابتدائية", order: 1, accent: "#12857f", soft: "rgba(24,166,160,.14)" },
  middle: { label: "المرحلة المتوسطة", order: 2, accent: "#2867c7", soft: "rgba(40,103,199,.13)" },
  secondary: { label: "المرحلة الثانوية", order: 3, accent: "#654cc4", soft: "rgba(101,76,196,.13)" },
  other: { label: "فصول أخرى", order: 4, accent: "#5b6b82", soft: "rgba(91,107,130,.13)" },
};

const ORDINALS: Record<string, number> = {
  "الأول": 1, "الاول": 1, "أول": 1, "اول": 1, "الأولى": 1, "الأولي": 1, "أولى": 1,
  "الثاني": 2, "ثاني": 2, "الثانية": 2, "ثانية": 2,
  "الثالث": 3, "ثالث": 3, "الثالثة": 3, "ثالثة": 3,
  "الرابع": 4, "رابع": 4, "الرابعة": 4,
  "الخامس": 5, "خامس": 5, "الخامسة": 5,
  "السادس": 6, "سادس": 6, "السادسة": 6,
  "السابع": 7, "سابع": 7, "السابعة": 7,
  "الثامن": 8, "ثامن": 8, "الثامنة": 8,
  "التاسع": 9, "تاسع": 9, "التاسعة": 9,
  "العاشر": 10, "عاشر": 10, "العاشرة": 10,
  "الحادي عشر": 11, "الحادية عشرة": 11, "حادي عشر": 11, "حادية عشرة": 11,
  "الثاني عشر": 12, "الثانية عشرة": 12, "ثاني عشر": 12, "ثانية عشرة": 12,
};
const ORDINAL_LABEL = [
  "", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس",
  "السابع", "الثامن", "التاسع", "العاشر", "الحادي عشر", "الثاني عشر",
];
const SECTION_LETTERS_AR: Record<string, string> = {
  a: "أ", b: "ب", c: "ج", d: "د", e: "هـ", f: "و", g: "ز", h: "ح",
};

function normalizeDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

function stageFromGrade(grade: number): StageKey {
  if (grade <= 6) return "primary";
  if (grade <= 9) return "middle";
  return "secondary";
}

/** First grade number of a stage (primary 1, middle 7, secondary 10). */
const STAGE_BASE: Partial<Record<StageKey, number>> = { primary: 1, middle: 7, secondary: 10 };
const STAGE_ADJECTIVE: Partial<Record<StageKey, string>> = {
  primary: "الابتدائي", middle: "المتوسط", secondary: "الثانوي",
};

/**
 * Parse a raw class_name ("أول ثانوي / أ", "الصف الخامس الابتدائي - ب",
 * "5A", "Grade 10-B", "ثالث متوسط/ج"…) into stage + grade + section so the
 * page can group students stage → class. Unrecognised names keep the
 * school's own label under "فصول أخرى" — nothing is hidden or renamed away.
 */
export function parseClassName(rawValue: string): ParsedClass {
  const raw = normalizeDigits(String(rawValue ?? "").trim());
  const fallback: ParsedClass = {
    stageKey: "other", stageLabel: STAGES.other.label, stageOrder: STAGES.other.order,
    gradeOrder: 99, label: classLabelAr(raw), sectionOrder: 99,
  };
  if (!raw || raw === "—") return { ...fallback, label: "بدون فصل" };

  let stageKey: StageKey | null = null;
  if (/روضة|تمهيدي|رياض\s*الأطفال|kindergarten|\bkg\b/i.test(raw)) stageKey = "kindergarten";
  else if (/ابتدائ|primary|elementary/i.test(raw)) stageKey = "primary";
  else if (/متوسط|إعدادي|اعدادي|middle|preparatory/i.test(raw)) stageKey = "middle";
  else if (/ثانوي|secondary|high\s*school/i.test(raw)) stageKey = "secondary";

  // Section: "شعبة أ" / "فصل 2" / trailing "/ أ" / "-B" / attached "5A".
  let section: string | null = null;
  const sectionWord = raw.match(/(?:شعبة|الشعبة|فصل|section|sec\.?)\s*[:#-]?\s*([أ-ي]ـ?|[a-h]|\d{1,2})\s*$/i);
  const sectionTail = raw.match(/[/\-–]\s*([أ-ي]ـ?|[a-h])\s*$/i);
  const sectionAttached = raw.match(/\d\s*([a-h])\s*$/i);
  const sectionRaw = sectionWord?.[1] ?? sectionTail?.[1] ?? sectionAttached?.[1] ?? null;
  if (sectionRaw) {
    section = /^\d+$/.test(sectionRaw)
      ? sectionRaw
      : (SECTION_LETTERS_AR[sectionRaw.toLowerCase()] ?? sectionRaw);
  }
  const sectionOrder = section
    ? (/^\d+$/.test(section) ? Number(section) : "أبجدهوزحطي".indexOf(section[0]) + 1 || 50)
    : 0;

  // "أ-1" style codes are section/class codes, not a grade — keep as recorded.
  if (/^[أ-يa-h]\s*[-/–]\s*\d{1,2}$/i.test(raw)) return fallback;

  // Grade: Arabic ordinal (longest first) or a 1..12 number.
  let grade: number | null = null;
  for (const word of Object.keys(ORDINALS).sort((a, b) => b.length - a.length)) {
    if (raw.includes(word)) { grade = ORDINALS[word]; break; }
  }
  if (grade === null) {
    const num = raw.match(/\d{1,2}/);
    if (num) {
      const n = Number(num[0]);
      if (n >= 1 && n <= 12) grade = n;
    }
  }

  if (stageKey === "kindergarten") {
    return {
      stageKey, stageLabel: STAGES.kindergarten.label, stageOrder: 0,
      gradeOrder: grade ?? 0,
      label: section ? `رياض الأطفال · شعبة ${section}` : "رياض الأطفال",
      sectionOrder,
    };
  }
  if (grade === null) {
    if (stageKey) {
      const st = STAGES[stageKey];
      return {
        stageKey, stageLabel: st.label, stageOrder: st.order, gradeOrder: 90,
        label: section ? `${st.label} · شعبة ${section}` : classLabelAr(raw), sectionOrder,
      };
    }
    return { ...fallback, sectionOrder };
  }

  // "أول ثانوي" / "1 ثانوي" is stage-relative (1..3 / 1..6); "الصف العاشر" is overall.
  let overall = grade;
  if (stageKey && STAGE_BASE[stageKey]) {
    const base = STAGE_BASE[stageKey]!;
    const span = stageKey === "primary" ? 6 : 3;
    if (grade <= span) overall = base + grade - 1;
  } else if (!stageKey) {
    stageKey = stageFromGrade(grade);
  }
  const st = STAGES[stageKey];
  const relative = overall - (STAGE_BASE[stageKey] ?? 1) + 1;
  const gradeLabel = stageKey === "primary" && relative === overall
    ? `الصف ${ORDINAL_LABEL[overall]} الابتدائي`
    : `${ORDINAL_LABEL[relative] ?? relative} ${STAGE_ADJECTIVE[stageKey] ?? ""}`.trim();
  return {
    stageKey, stageLabel: st.label, stageOrder: st.order, gradeOrder: overall,
    label: section ? `${gradeLabel} · شعبة ${section}` : gradeLabel,
    sectionOrder,
  };
}

/* ------------------------------------------------------------ soft risk UI */
/* Deliberately desaturated: risk is information, not an alarm wall. */

const RISK_SOFT = {
  High: {
    label: "خطورة عالية", icon: <AlertTriangle className="h-4 w-4" aria-hidden />,
    pill: "bg-[#f7e9e7] text-[#96504a] ring-[#ecd6d2] dark:bg-[rgba(150,80,74,.16)] dark:text-[#dfa8a1] dark:ring-[rgba(223,168,161,.28)]",
    bar: "bg-[#cf948c]", glow: "rgba(207,148,140,.35)",
  },
  Medium: {
    label: "خطورة متوسطة", icon: <MinusCircle className="h-4 w-4" aria-hidden />,
    pill: "bg-[#f6efdd] text-[#86682e] ring-[#eadfc0] dark:bg-[rgba(134,104,46,.16)] dark:text-[#dec491] dark:ring-[rgba(222,196,145,.28)]",
    bar: "bg-[#d3b273]", glow: "rgba(211,178,115,.35)",
  },
  Low: {
    label: "خطورة منخفضة", icon: <CheckCircle2 className="h-4 w-4" aria-hidden />,
    pill: "bg-[#e6f1eb] text-[#40755f] ring-[#d2e5da] dark:bg-[rgba(64,117,95,.16)] dark:text-[#9cc9b4] dark:ring-[rgba(156,201,180,.28)]",
    bar: "bg-[#86b49d]", glow: "rgba(134,180,157,.35)",
  },
} as const;

function riskSoft(level: unknown) {
  const n = normalizeRiskLevel(level);
  return n ? RISK_SOFT[n] : { ...RISK_SOFT.Medium, label: "خطورة غير محددة" };
}

/* -------------------------------------------------------------- tilt card */

function StudentCard({
  student, index, onOpenProfile, onOpenPlan,
}: {
  student: CohortStudentItem;
  index: number;
  onOpenProfile: (s: CohortStudentItem) => void;
  onOpenPlan?: (s: CohortStudentItem) => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const avg = averagePct(student);
  const plan = planStatus(student);
  const risk = riskSoft(student.risk_level);
  const pct = Math.max(0, Math.min(100, student.risk_percent || 0));

  const onTilt = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform =
      `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-3px)`;
  };
  const resetTilt = () => { if (ref.current) ref.current.style.transform = ""; };

  return (
    <li
      ref={ref}
      onPointerMove={onTilt}
      onPointerLeave={resetTilt}
      className="tilt-card anim-rise editorial-card group relative flex flex-col overflow-hidden p-4"
      style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
    >
      {/* soft risk-tinted top edge + corner glow (muted, never saturated red) */}
      <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${risk.bar} opacity-70`} />
      <span
        aria-hidden
        className="pointer-events-none absolute -left-10 -top-10 h-28 w-28 rounded-full opacity-60 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: risk.glow }}
      />
      <div className="relative flex items-start gap-3">
        <StudentAvatar student={student} size="sm" />
        <div className="min-w-0 flex-1">
          <span
            className="block max-w-full truncate text-start text-base font-extrabold leading-snug"
            title={studentName(student)}
          >
            {studentName(student)}
          </span>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs font-semibold text-[var(--text-secondary)]">
            <span className="ltr-num">{student.student_id}</span>
            <span aria-hidden>·</span>
            <span>{subjectLabelAr(student.subject)}</span>
          </p>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ring-1 ${risk.pill}`}>
          {risk.icon}
          {risk.label.replace("خطورة ", "")}
          <span className="ltr-num">{pct.toFixed(0)}%</span>
        </span>
      </div>

      <div
        className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]"
        role="img"
        aria-label={`${risk.label} ${pct.toFixed(1)}%`}
      >
        <div className={`risk-bar-fill h-full rounded-full ${risk.bar}`} style={{ width: `${pct}%` }} />
      </div>

      <dl className="relative mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <BarChart3 className="h-4 w-4 text-teal-600" aria-hidden />
          المعدل <span className="ltr-num text-sm font-extrabold text-[var(--text-primary)]">{avg !== null ? `${avg}%` : "—"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarX2 className="h-4 w-4 text-teal-600" aria-hidden />
          الغياب <span className="ltr-num text-sm font-extrabold text-[var(--text-primary)]">{student.absences ?? "—"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ClipboardList className="h-4 w-4 text-teal-600" aria-hidden />
          {plan.label}
        </span>
      </dl>

      <div className="relative mt-auto flex gap-2 pt-3.5">
        <button
          type="button"
          onClick={() => onOpenProfile(student)}
          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-btn bg-navy-900 px-3 text-sm font-extrabold text-white transition hover:bg-teal-700"
        >
          <UserRoundSearch className="h-4 w-4" aria-hidden /> فتح الملف
        </button>
        {onOpenPlan && (
          <button
            type="button"
            onClick={() => onOpenPlan(student)}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-sm font-extrabold transition hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-200"
          >
            <ClipboardList className="h-4 w-4" aria-hidden /> خطة التحسين
          </button>
        )}
      </div>
    </li>
  );
}

/* ------------------------------------------------------------ group types */

interface ClassGroup {
  key: string; // raw class_name
  parsed: ParsedClass;
  students: CohortStudentItem[];
  high: number;
  avgRisk: number;
}
interface StageGroup {
  key: StageKey;
  label: string;
  order: number;
  classes: ClassGroup[];
  total: number;
  high: number;
}

/** Students page: calm summary hero, search/filter/sort toolbar, then
 *  stage → class accordions (parsed from class_name) with compact tilt
 *  cards, per-class "show more" pagination, and a table view. */
export function StudentsPage({
  cohortStudents,
  searchQuery,
  onOpenProfile,
  onOpenPlan,
}: StudentsPageProps) {
  const [localQuery, setLocalQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("risk_desc");
  const [view, setView] = useState<ViewMode>("cards");
  const [openOverrides, setOpenOverrides] = useState<Record<string, boolean>>({});
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [tableLimit, setTableLimit] = useState(TABLE_PAGE_SIZE);
  const query = (localQuery || searchQuery).trim().toLowerCase();

  const realStudents = useMemo(
    () => cohortStudents.filter((s) => s.source_origin !== "sample"),
    [cohortStudents]
  );

  const parsedByClass = useMemo(() => {
    const map = new Map<string, ParsedClass>();
    for (const s of realStudents) {
      const c = studentClass(s);
      if (!map.has(c)) map.set(c, parseClassName(c));
    }
    return map;
  }, [realStudents]);

  const classes = useMemo(() => {
    const set = new Map<string, number>();
    for (const s of realStudents) {
      const c = studentClass(s);
      if (c && c !== "—") set.set(c, (set.get(c) ?? 0) + 1);
    }
    return [...set.entries()].sort((a, b) => {
      const pa = parsedByClass.get(a[0])!;
      const pb = parsedByClass.get(b[0])!;
      return pa.stageOrder - pb.stageOrder || pa.gradeOrder - pb.gradeOrder ||
        pa.sectionOrder - pb.sectionOrder || pa.label.localeCompare(pb.label, "ar");
    });
  }, [realStudents, parsedByClass]);

  const counts = useMemo(
    () => ({
      all: realStudents.length,
      High: realStudents.filter((s) => isRiskLevel(s.risk_level, "High")).length,
      Medium: realStudents.filter((s) => isRiskLevel(s.risk_level, "Medium")).length,
      Low: realStudents.filter((s) => isRiskLevel(s.risk_level, "Low")).length,
    }),
    [realStudents]
  );

  const summary = useMemo(() => {
    const avgs = realStudents.map(averagePct).filter((v): v is number => v !== null);
    return {
      avgGrade: avgs.length ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null,
      avgRisk: realStudents.length
        ? Math.round((realStudents.reduce((a, s) => a + (s.risk_percent || 0), 0) / realStudents.length) * 10) / 10
        : null,
    };
  }, [realStudents]);

  const students = useMemo(() => {
    const filtered = realStudents
      .filter((s) => riskFilter === "all" || normalizeRiskLevel(s.risk_level) === riskFilter)
      .filter((s) => classFilter === "all" || studentClass(s) === classFilter)
      .filter((s) => {
        if (!query) return true;
        const parsed = parsedByClass.get(studentClass(s));
        return (
          studentName(s).toLowerCase().includes(query) ||
          s.student_id.toLowerCase().includes(query) ||
          studentClass(s).toLowerCase().includes(query) ||
          classLabelAr(studentClass(s)).toLowerCase().includes(query) ||
          (parsed?.label.toLowerCase().includes(query) ?? false) ||
          (parsed?.stageLabel.toLowerCase().includes(query) ?? false)
        );
      });
    const by: Record<SortKey, (a: CohortStudentItem, b: CohortStudentItem) => number> = {
      risk_desc: (a, b) => b.risk_percent - a.risk_percent,
      risk_asc: (a, b) => a.risk_percent - b.risk_percent,
      name: (a, b) => studentName(a).localeCompare(studentName(b), "ar"),
      absences: (a, b) => (b.absences ?? -1) - (a.absences ?? -1),
      average: (a, b) => (averagePct(b) ?? -1) - (averagePct(a) ?? -1),
    };
    return filtered.slice().sort(by[sortKey]);
  }, [realStudents, query, riskFilter, classFilter, sortKey, parsedByClass]);

  const stageGroups = useMemo<StageGroup[]>(() => {
    const byClass = new Map<string, ClassGroup>();
    for (const s of students) {
      const key = studentClass(s);
      let g = byClass.get(key);
      if (!g) {
        g = { key, parsed: parsedByClass.get(key) ?? parseClassName(key), students: [], high: 0, avgRisk: 0 };
        byClass.set(key, g);
      }
      g.students.push(s);
      if (isRiskLevel(s.risk_level, "High")) g.high += 1;
    }
    for (const g of byClass.values()) {
      g.avgRisk = g.students.length
        ? Math.round((g.students.reduce((a, s) => a + (s.risk_percent || 0), 0) / g.students.length) * 10) / 10
        : 0;
    }
    const byStage = new Map<StageKey, StageGroup>();
    for (const g of byClass.values()) {
      let st = byStage.get(g.parsed.stageKey);
      if (!st) {
        st = { key: g.parsed.stageKey, label: g.parsed.stageLabel, order: g.parsed.stageOrder, classes: [], total: 0, high: 0 };
        byStage.set(g.parsed.stageKey, st);
      }
      st.classes.push(g);
      st.total += g.students.length;
      st.high += g.high;
    }
    const groups = [...byStage.values()].sort((a, b) => a.order - b.order);
    for (const st of groups) {
      st.classes.sort((a, b) =>
        a.parsed.gradeOrder - b.parsed.gradeOrder ||
        a.parsed.sectionOrder - b.parsed.sectionOrder ||
        a.parsed.label.localeCompare(b.parsed.label, "ar"));
    }
    return groups;
  }, [students, parsedByClass]);

  const hasFilters = Boolean(localQuery) || riskFilter !== "all" || classFilter !== "all";
  const filtering = hasFilters || Boolean(query);

  // New search/filter → fresh accordion defaults + pagination.
  const filterSignature = `${query}|${riskFilter}|${classFilter}|${sortKey}`;
  useEffect(() => {
    setOpenOverrides({});
    setLimits({});
    setTableLimit(TABLE_PAGE_SIZE);
  }, [filterSignature]);

  const clearFilters = () => {
    setLocalQuery("");
    setRiskFilter("all");
    setClassFilter("all");
  };

  /** Default: while filtering everything opens; otherwise first stage +
   *  its first class open, the rest calmly closed. User toggles win. */
  const isOpen = (id: string, defaultOpen: boolean) =>
    openOverrides[id] ?? (filtering ? true : defaultOpen);
  const toggle = (id: string, currentlyOpen: boolean) =>
    setOpenOverrides((o) => ({ ...o, [id]: !currentlyOpen }));
  const setAllOpen = (open: boolean) => {
    const next: Record<string, boolean> = {};
    for (const st of stageGroups) {
      next[`stage:${st.key}`] = open;
      for (const c of st.classes) next[`class:${c.key}`] = open;
    }
    setOpenOverrides(next);
  };

  const riskChips: { value: RiskFilter; label: string; icon: React.ReactNode }[] = [
    { value: "all", label: `الكل (${counts.all})`, icon: <Users className="h-4 w-4" aria-hidden /> },
    { value: "High", label: `عالية (${counts.High})`, icon: <AlertTriangle className="h-4 w-4" aria-hidden /> },
    { value: "Medium", label: `متوسطة (${counts.Medium})`, icon: <MinusCircle className="h-4 w-4" aria-hidden /> },
    { value: "Low", label: `منخفضة (${counts.Low})`, icon: <CheckCircle2 className="h-4 w-4" aria-hidden /> },
  ];

  const summaryChips = [
    { label: "متوسط المعدل", value: summary.avgGrade !== null ? `${summary.avgGrade}%` : "—" },
    { label: "متوسط الخطورة", value: summary.avgRisk !== null ? `${summary.avgRisk}%` : "—" },
  ];

  return (
    <div className="space-y-4">
      {/* Calm gradient hero: title + one-line summary (no alarm tiles) */}
      <header className="scene-3d relative overflow-hidden rounded-card bg-gradient-to-l from-navy-950 via-navy-900 to-teal-800 px-5 py-5 text-white shadow-glow">
        <span aria-hidden className="anim-aurora pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full bg-teal-500/30 blur-3xl" />
        <span aria-hidden className="anim-aurora pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-ai-500/25 blur-3xl" style={{ animationDelay: "-6s" }} />
        <span aria-hidden className="pointer-events-none absolute -left-8 bottom-0 h-36 w-36 rounded-full border border-white/10" />
        <span aria-hidden className="pointer-events-none absolute -left-2 bottom-6 h-36 w-36 rounded-full border border-white/10" />
        <div className="relative flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="min-w-[220px] flex-1">
            <h2 className="flex items-center gap-3 font-display text-2xl font-extrabold">
              <span className="glass-chip flex h-11 w-11 items-center justify-center !rounded-2xl text-teal-700">
                <Users className="h-6 w-6" aria-hidden />
              </span>
              الطلاب
            </h2>
            <p className="mt-1.5 text-sm font-semibold text-white/80">
              مرتّبون حسب المرحلة والفصل — اضغط على أي طالب لفتح ملفه الكامل.
            </p>
          </div>
        </div>
      </header>

      {/* Toolbar: search + risk chips + class/sort + view, one compact card */}
      <div className="editorial-card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
            <input
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="ابحث بالاسم أو المعرّف أو الفصل أو المرحلة…"
              aria-label="بحث في الطلاب"
              className="h-[48px] w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] pl-3 pr-11 text-base outline-none transition focus:border-teal-600"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="تصفية حسب الخطورة">
            {riskChips.map((chip) => (
              <button
                key={chip.value}
                type="button"
                aria-pressed={riskFilter === chip.value}
                onClick={() => setRiskFilter(chip.value)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-extrabold ring-1 transition ${
                  riskFilter === chip.value
                    ? "bg-navy-900 text-white ring-navy-900"
                    : "bg-[var(--surface-card)] text-[var(--text-secondary)] ring-[var(--border-hairline)] hover:text-[var(--text-primary)]"
                }`}
              >
                {chip.icon}
                {chip.label}
              </button>
            ))}
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-extrabold text-[#96504a] ring-1 ring-[#ecd6d2] transition hover:bg-[#f7e9e7] dark:text-[#dfa8a1] dark:ring-[rgba(223,168,161,.3)] dark:hover:bg-[rgba(150,80,74,.16)]"
              >
                <FilterX className="h-4 w-4" aria-hidden /> مسح الفلاتر
              </button>
            )}
            <div className="flex overflow-hidden rounded-btn ring-1 ring-[var(--border-hairline)]" role="group" aria-label="طريقة العرض">
            {(
              [
                ["cards", "بطاقات", <LayoutGrid key="g" className="h-4 w-4" aria-hidden />],
                ["table", "جدول", <Table2 key="t" className="h-4 w-4" aria-hidden />],
              ] as const
            ).map(([value, label, icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={`inline-flex min-h-[46px] items-center gap-1.5 px-3.5 text-sm font-extrabold transition ${
                  view === value
                    ? "bg-navy-900 text-white"
                    : "bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        </div>
          <div className="flex overflow-hidden rounded-btn ring-1 ring-[var(--border-hairline)]" role="group" aria-label="طريقة العرض">
            {(
              [
                ["cards", "بطاقات", <LayoutGrid key="g" className="h-4 w-4" aria-hidden />],
                ["table", "جدول", <Table2 key="t" className="h-4 w-4" aria-hidden />],
              ] as const
            ).map(([value, label, icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={`inline-flex min-h-[46px] items-center gap-1.5 px-3.5 text-sm font-extrabold transition ${
                  view === value
                    ? "bg-navy-900 text-white"
                    : "bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        </div>

        <details>
          <summary className="cursor-pointer text-sm font-extrabold text-[var(--text-secondary)]">
            فلاتر إضافية: الفصل والترتيب وفتح/طيّ المجموعات
          </summary>
          <div className="mt-3 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[170px] flex-1 flex-col gap-1 text-xs font-extrabold text-[var(--text-secondary)] sm:max-w-[230px]">
            <span className="flex items-center gap-1.5">
              <School className="h-4 w-4 text-teal-600" aria-hidden /> الفصل
            </span>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="تصفية حسب الفصل"
              className="min-h-[46px] rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-sm font-bold outline-none transition focus:border-teal-600"
            >
              <option value="all">كل الفصول ({counts.all})</option>
              {classes.map(([cls, n]) => (
                <option key={cls} value={cls}>
                  {parsedByClass.get(cls)?.label ?? classLabelAr(cls)} ({n})
                </option>
              ))}
            </select>
          </label>

          <label className="flex min-w-[170px] flex-1 flex-col gap-1 text-xs font-extrabold text-[var(--text-secondary)] sm:max-w-[230px]">
            <span className="flex items-center gap-1.5">
              <ArrowUpDown className="h-4 w-4 text-teal-600" aria-hidden /> الترتيب داخل الفصل
            </span>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="ترتيب الطلاب"
              className="min-h-[46px] rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-sm font-bold outline-none transition focus:border-teal-600"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>

          <div className="ms-auto flex items-center gap-2">
            {view === "cards" && stageGroups.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setAllOpen(true)}
                  className="inline-flex min-h-[46px] items-center gap-1.5 rounded-btn px-3 text-sm font-extrabold text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)] transition hover:text-teal-700 dark:hover:text-teal-200"
                >
                  <ChevronsUpDown className="h-4 w-4" aria-hidden /> فتح الكل
                </button>
                <button
                  type="button"
                  onClick={() => setAllOpen(false)}
                  className="inline-flex min-h-[46px] items-center gap-1.5 rounded-btn px-3 text-sm font-extrabold text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)] transition hover:text-teal-700 dark:hover:text-teal-200"
                >
                  <ChevronsDownUp className="h-4 w-4" aria-hidden /> طيّ الكل
                </button>
              </>
            )}
          </div>
        </div>

        <p className="text-xs font-bold text-[var(--text-secondary)]" aria-live="polite">
          النتائج: <span className="ltr-num font-extrabold text-[var(--text-primary)]">{students.length}</span>
          {" "}من <span className="ltr-num font-extrabold text-[var(--text-primary)]">{counts.all}</span> طالبًا
          {view === "cards" && stageGroups.length > 0 && (
            <> · <span className="ltr-num font-extrabold text-[var(--text-primary)]">{stageGroups.length}</span> مرحلة
            · <span className="ltr-num font-extrabold text-[var(--text-primary)]">{stageGroups.reduce((a, s) => a + s.classes.length, 0)}</span> فصلًا</>
          )}
          {" · "}
          {summaryChips.map((c) => `${c.label} ${c.value}`).join(" · ")}
        </p>
          </div>
        </details>
      </div>

      {students.length === 0 ? (
        <div className="rounded-card border border-dashed border-[var(--border-hairline)] bg-[var(--surface-card)] p-10 text-center">
          <span className="mx-auto mb-3 flex w-fit">
            <IconBadge icon={<UserRoundSearch />} tone="gold" size="lg" />
          </span>
          <p className="text-lg font-extrabold">لا يوجد طلاب مطابقون</p>
          <p className="mt-2 text-base text-[var(--text-secondary)]">
            {counts.all === 0
              ? "استورد من جداول بيانات جوجل أو أدخل بيانات طالب لبدء المتابعة."
              : "جرّب تعديل البحث أو الفلاتر."}
          </p>
        </div>
      ) : view === "table" ? (
        <div className="space-y-3">
          <StudentTable
            students={students.slice(0, tableLimit)}
            onOpenProfile={onOpenProfile}
            onOpenPlan={onOpenPlan}
          />
          {students.length > tableLimit && (
            <button
              type="button"
              onClick={() => setTableLimit((n) => n + TABLE_PAGE_SIZE)}
              className="mx-auto flex min-h-[46px] items-center gap-2 rounded-btn px-5 text-sm font-extrabold text-teal-700 ring-1 ring-teal-200 transition hover:bg-teal-50 dark:text-teal-200 dark:ring-teal-800 dark:hover:bg-teal-900/30"
            >
              <ChevronDown className="h-4 w-4" aria-hidden />
              عرض المزيد ({students.length - tableLimit} متبقٍّ)
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {stageGroups.map((stage, stageIdx) => {
            const stageId = `stage:${stage.key}`;
            const stageOpen = isOpen(stageId, stageIdx === 0);
            const palette = STAGES[stage.key];
            return (
              <section
                key={stage.key}
                className="editorial-card anim-rise overflow-hidden"
                style={{ animationDelay: `${Math.min(stageIdx, 5) * 70}ms` }}
                aria-label={stage.label}
              >
                <button
                  type="button"
                  aria-expanded={stageOpen}
                  onClick={() => toggle(stageId, stageOpen)}
                  className="relative flex min-h-[64px] w-full flex-wrap items-center gap-x-3 gap-y-2 overflow-hidden px-4 py-3 text-start"
                  style={{ background: `linear-gradient(270deg, ${palette.soft}, transparent 65%)` }}
                >
                  <span
                    aria-hidden
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-card"
                    style={{ background: `linear-gradient(140deg, ${palette.accent}, #102b55 130%)` }}
                  >
                    <GraduationCap className="h-6 w-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-extrabold leading-snug">{stage.label}</span>
                    <span className="block text-xs font-bold text-[var(--text-secondary)]">
                      {stage.classes.length} فصلًا · {stage.total} طالبًا
                    </span>
                  </span>
                  {stage.high > 0 && (
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ring-1 ${RISK_SOFT.High.pill}`}>
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                      عالية: <span className="ltr-num">{stage.high}</span>
                    </span>
                  )}
                  <ChevronDown
                    aria-hidden
                    className={`h-5 w-5 shrink-0 text-[var(--text-secondary)] transition-transform duration-300 ${stageOpen ? "rotate-180" : ""}`}
                  />
                </button>

                <div className={`grid transition-[grid-template-rows] duration-300 ${stageOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <div className="overflow-hidden">
                    <div className="space-y-3 px-3 pb-4 pt-1 sm:px-4">
                      {stage.classes.map((cls, classIdx) => {
                        const classId = `class:${cls.key}`;
                        const classOpen = isOpen(classId, stageIdx === 0 && classIdx === 0);
                        const limit = limits[cls.key] ?? PAGE_SIZE;
                        const visible = cls.students.slice(0, limit);
                        const remaining = cls.students.length - visible.length;
                        return (
                          <div
                            key={cls.key}
                            className="overflow-hidden rounded-[16px] ring-1 ring-[var(--border-hairline)]"
                          >
                            <button
                              type="button"
                              aria-expanded={classOpen}
                              onClick={() => toggle(classId, classOpen)}
                              className="flex min-h-[54px] w-full flex-wrap items-center gap-x-3 gap-y-1.5 bg-[var(--surface-elevated)] px-3.5 py-2.5 text-start transition hover:bg-[var(--surface-card)]"
                            >
                              <span
                                aria-hidden
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                                style={{ background: `linear-gradient(140deg, ${palette.accent}cc, #102b55 140%)` }}
                              >
                                <School className="h-5 w-5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-base font-extrabold leading-snug">{cls.parsed.label}</span>
                                <span className="block text-xs font-bold text-[var(--text-secondary)]">
                                  {cls.students.length} طالبًا · متوسط الخطورة{" "}
                                  <span className="ltr-num">{cls.avgRisk}%</span>
                                </span>
                              </span>
                              {cls.high > 0 && (
                                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ring-1 ${RISK_SOFT.High.pill}`}>
                                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                                  <span className="ltr-num">{cls.high}</span> عالية
                                </span>
                              )}
                              <ChevronDown
                                aria-hidden
                                className={`h-5 w-5 shrink-0 text-[var(--text-secondary)] transition-transform duration-300 ${classOpen ? "rotate-180" : ""}`}
                              />
                            </button>

                            <div className={`grid transition-[grid-template-rows] duration-300 ${classOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                              <div className="overflow-hidden">
                                {classOpen && (
                                  <div className="px-3 pb-3.5 pt-3">
                                    <ul className="scene-3d grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                      {visible.map((st, i) => (
                                        <StudentCard
                                          key={`${st.student_id}-${st.subject}`}
                                          student={st}
                                          index={i}
                                          onOpenProfile={onOpenProfile}
                                          onOpenPlan={onOpenPlan}
                                        />
                                      ))}
                                    </ul>
                                    {(remaining > 0 || limit > PAGE_SIZE) && (
                                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                                        {remaining > 0 && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => setLimits((l) => ({ ...l, [cls.key]: limit + PAGE_SIZE }))}
                                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-btn px-4 text-sm font-extrabold text-teal-700 ring-1 ring-teal-200 transition hover:bg-teal-50 dark:text-teal-200 dark:ring-teal-800 dark:hover:bg-teal-900/30"
                                            >
                                              <ChevronDown className="h-4 w-4" aria-hidden />
                                              عرض المزيد ({remaining} متبقٍّ)
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setLimits((l) => ({ ...l, [cls.key]: cls.students.length }))}
                                              className="inline-flex min-h-[44px] items-center rounded-btn px-4 text-sm font-extrabold text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)] transition hover:text-teal-700 dark:hover:text-teal-200"
                                            >
                                              عرض الكل ({cls.students.length})
                                            </button>
                                          </>
                                        )}
                                        {limit > PAGE_SIZE && (
                                          <button
                                            type="button"
                                            onClick={() => setLimits((l) => ({ ...l, [cls.key]: PAGE_SIZE }))}
                                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-btn px-4 text-sm font-extrabold text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)] transition hover:text-teal-700 dark:hover:text-teal-200"
                                          >
                                            <ChevronDown className="h-4 w-4 rotate-180" aria-hidden />
                                            عرض أقل
                                          </button>
                                        )}
                                        <span className="text-xs font-bold text-[var(--text-secondary)]" aria-live="polite">
                                          يُعرض <span className="ltr-num">{visible.length}</span> من{" "}
                                          <span className="ltr-num">{cls.students.length}</span>
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
