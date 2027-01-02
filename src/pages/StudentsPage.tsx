import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  CalendarX2,
  CheckCircle2,
  ClipboardList,
  FilterX,
  Gauge,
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
import { RiskBadge } from "../components/RiskBadge";
import { IconBadge, StatTile, type Tone } from "../components/visual";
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

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "risk_desc", label: "الأعلى خطورة أولًا" },
  { value: "risk_asc", label: "الأقل خطورة أولًا" },
  { value: "name", label: "الاسم أبجديًا" },
  { value: "absences", label: "الأكثر غيابًا" },
  { value: "average", label: "المعدل الأعلى" },
];

function riskTone(level: unknown): Tone {
  if (isRiskLevel(level, "High")) return "rose";
  if (isRiskLevel(level, "Medium")) return "amber";
  return "mint";
}

function riskBarClass(level: unknown): string {
  if (isRiskLevel(level, "High")) return "bg-rose-600";
  if (isRiskLevel(level, "Medium")) return "bg-amber-500";
  return "bg-emerald-600";
}

/** Students page: summary tiles, search, risk + class filters, sorting,
 *  tilt-card grid / table toggle, honest empty state. */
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
  const query = (localQuery || searchQuery).trim().toLowerCase();

  const realStudents = useMemo(
    () => cohortStudents.filter((s) => s.source_origin !== "sample"),
    [cohortStudents]
  );

  const classes = useMemo(() => {
    const set = new Map<string, number>();
    for (const s of realStudents) {
      const c = studentClass(s);
      if (c && c !== "—") set.set(c, (set.get(c) ?? 0) + 1);
    }
    return [...set.entries()].sort((a, b) =>
      classLabelAr(a[0]).localeCompare(classLabelAr(b[0]), "ar")
    );
  }, [realStudents]);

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
    const avgs = realStudents
      .map(averagePct)
      .filter((v): v is number => v !== null);
    const abs = realStudents
      .map((s) => s.absences)
      .filter((v): v is number => typeof v === "number");
    return {
      avgGrade: avgs.length
        ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length)
        : null,
      avgAbsences: abs.length
        ? Math.round((abs.reduce((a, b) => a + b, 0) / abs.length) * 10) / 10
        : null,
      avgRisk: realStudents.length
        ? Math.round(
            (realStudents.reduce((a, s) => a + (s.risk_percent || 0), 0) /
              realStudents.length) *
              10
          ) / 10
        : null,
    };
  }, [realStudents]);

  const students = useMemo(() => {
    const filtered = realStudents
      .filter((s) => riskFilter === "all" || normalizeRiskLevel(s.risk_level) === riskFilter)
      .filter((s) => classFilter === "all" || studentClass(s) === classFilter)
      .filter(
        (s) =>
          !query ||
          studentName(s).toLowerCase().includes(query) ||
          s.student_id.toLowerCase().includes(query) ||
          studentClass(s).toLowerCase().includes(query) ||
          classLabelAr(studentClass(s)).toLowerCase().includes(query)
      );
    const by: Record<SortKey, (a: CohortStudentItem, b: CohortStudentItem) => number> = {
      risk_desc: (a, b) => b.risk_percent - a.risk_percent,
      risk_asc: (a, b) => a.risk_percent - b.risk_percent,
      name: (a, b) => studentName(a).localeCompare(studentName(b), "ar"),
      absences: (a, b) => (b.absences ?? -1) - (a.absences ?? -1),
      average: (a, b) => (averagePct(b) ?? -1) - (averagePct(a) ?? -1),
    };
    return filtered.slice().sort(by[sortKey]);
  }, [realStudents, query, riskFilter, classFilter, sortKey]);

  const hasFilters =
    Boolean(localQuery) || riskFilter !== "all" || classFilter !== "all";
  const clearFilters = () => {
    setLocalQuery("");
    setRiskFilter("all");
    setClassFilter("all");
  };

  const riskChips: { value: RiskFilter; label: string; icon: React.ReactNode }[] = [
    { value: "all", label: `الكل (${counts.all})`, icon: <Users className="h-5 w-5" /> },
    { value: "High", label: `خطورة عالية (${counts.High})`, icon: <AlertTriangle className="h-5 w-5" /> },
    { value: "Medium", label: `متوسطة (${counts.Medium})`, icon: <MinusCircle className="h-5 w-5" /> },
    { value: "Low", label: `منخفضة (${counts.Low})`, icon: <CheckCircle2 className="h-5 w-5" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-3 font-display text-3xl font-extrabold">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-teal-600 text-white shadow-glow">
              <Users className="h-6 w-6" />
            </span>
            الطلاب
          </h2>
          <p className="mt-2 flex items-center gap-2 text-base font-semibold text-[var(--text-secondary)]">
            <UserRoundSearch className="h-5 w-5 text-teal-600" />
            اضغط على أي طالب لفتح ملفه الكامل وأرشيفه.
          </p>
        </div>
        <div className="relative w-full sm:w-auto">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="ابحث بالاسم أو المعرّف أو الفصل…"
            aria-label="بحث في الطلاب"
            className="h-[52px] w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] pl-3 pr-11 text-base outline-none transition focus:border-teal-600 sm:w-80"
          />
        </div>
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          value={String(counts.all)}
          label="إجمالي الطلاب"
          tone="navy"
          pct={100}
        />
        <StatTile
          value={String(counts.High)}
          label="خطورة عالية"
          tone="rose"
          pct={counts.all ? (counts.High / counts.all) * 100 : 0}
        />
        <StatTile
          value={summary.avgGrade !== null ? `${summary.avgGrade}%` : "—"}
          label="متوسط المعدل العام"
          tone="teal"
          pct={summary.avgGrade ?? 0}
        />
        <StatTile
          value={summary.avgRisk !== null ? `${summary.avgRisk}%` : "—"}
          label={`متوسط مؤشر الخطورة${summary.avgAbsences !== null ? ` · غياب ${summary.avgAbsences}` : ""}`}
          tone="gold"
          pct={summary.avgRisk ?? 0}
        />
      </div>

      {/* Filters + sort + view toggle */}
      <div className="editorial-card space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="تصفية حسب الخطورة">
          {riskChips.map((chip) => (
            <button
              key={chip.value}
              type="button"
              aria-pressed={riskFilter === chip.value}
              onClick={() => setRiskFilter(chip.value)}
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 py-2 text-base font-extrabold ring-1 transition ${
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
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 py-2 text-base font-extrabold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-50"
            >
              <FilterX className="h-5 w-5" /> مسح الفلاتر
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[180px] flex-1 flex-col gap-1.5 text-sm font-extrabold text-[var(--text-secondary)] sm:max-w-[240px]">
            <span className="flex items-center gap-1.5">
              <School className="h-4 w-4 text-teal-600" /> الفصل
            </span>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="تصفية حسب الفصل"
              className="min-h-[48px] rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-base font-bold outline-none transition focus:border-teal-600"
            >
              <option value="all">كل الفصول ({counts.all})</option>
              {classes.map(([cls, n]) => (
                <option key={cls} value={cls}>
                  {classLabelAr(cls)} ({n})
                </option>
              ))}
            </select>
          </label>

          <label className="flex min-w-[180px] flex-1 flex-col gap-1.5 text-sm font-extrabold text-[var(--text-secondary)] sm:max-w-[240px]">
            <span className="flex items-center gap-1.5">
              <ArrowUpDown className="h-4 w-4 text-teal-600" /> الترتيب
            </span>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="ترتيب الطلاب"
              className="min-h-[48px] rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-base font-bold outline-none transition focus:border-teal-600"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          <div
            className="ms-auto flex overflow-hidden rounded-btn ring-1 ring-[var(--border-hairline)]"
            role="group"
            aria-label="طريقة العرض"
          >
            {(
              [
                ["cards", "بطاقات", <LayoutGrid key="g" className="h-5 w-5" />],
                ["table", "جدول", <Table2 key="t" className="h-5 w-5" />],
              ] as const
            ).map(([value, label, icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={`inline-flex min-h-[48px] items-center gap-2 px-4 text-base font-extrabold transition ${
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

        <p className="flex items-center gap-2 text-sm font-bold text-[var(--text-secondary)]" aria-live="polite">
          <BarChart3 className="h-4 w-4 text-teal-600" />
          النتائج: <span className="ltr-num font-extrabold text-[var(--text-primary)]">{students.length}</span>
          من <span className="ltr-num font-extrabold text-[var(--text-primary)]">{counts.all}</span> طالبًا
        </p>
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
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="btn-primary mt-4 px-5 py-2.5 text-sm font-extrabold"
            >
              <FilterX className="h-4 w-4" /> مسح الفلاتر
            </button>
          )}
        </div>
      ) : view === "table" ? (
        <StudentTable students={students} onOpenProfile={onOpenProfile} onOpenPlan={onOpenPlan} />
      ) : (
        <ul className="scene-3d grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {students.map((st, i) => {
            const avg = averagePct(st);
            const plan = planStatus(st);
            return (
              <li
                key={`${st.student_id}-${st.subject}`}
                className="tilt-card anim-rise editorial-card flex flex-col p-5"
                style={{ animationDelay: `${Math.min(i, 12) * 60}ms` }}
              >
                <div className="flex items-start gap-3.5">
                  <StudentAvatar student={st} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-extrabold">{studentName(st)}</p>
                    <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-[var(--text-secondary)]">
                      <span className="ltr-num">{st.student_id}</span>
                      <span className="inline-flex items-center gap-1">
                        <School className="h-4 w-4 text-teal-600" />
                        {classLabelAr(studentClass(st))}
                      </span>
                      <span>{subjectLabelAr(st.subject)}</span>
                    </p>
                  </div>
                  <IconBadge
                    icon={
                      isRiskLevel(st.risk_level, "High") ? (
                        <AlertTriangle />
                      ) : isRiskLevel(st.risk_level, "Medium") ? (
                        <MinusCircle />
                      ) : (
                        <CheckCircle2 />
                      )
                    }
                    tone={riskTone(st.risk_level)}
                  />
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <RiskBadge level={st.risk_level} percent={st.risk_percent} />
                    <span className="inline-flex items-center gap-1 text-sm font-bold text-[var(--text-secondary)]">
                      <Gauge className="h-4 w-4" /> مؤشر الخطورة
                    </span>
                  </div>
                  <div
                    className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]"
                    role="img"
                    aria-label={`مؤشر الخطورة ${st.risk_percent.toFixed(1)}%`}
                  >
                    <div
                      className={`risk-bar-fill h-full rounded-full ${riskBarClass(st.risk_level)}`}
                      style={{ width: `${Math.max(0, Math.min(100, st.risk_percent))}%` }}
                    />
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-2xl bg-[var(--surface-elevated)] p-2.5 ring-1 ring-[var(--border-hairline)]">
                    <dt className="flex items-center justify-center gap-1 text-[13px] font-bold text-[var(--text-secondary)]">
                      <BarChart3 className="h-3.5 w-3.5" /> المعدل
                    </dt>
                    <dd className="text-base font-extrabold ltr-num">
                      {avg !== null ? `${avg}%` : "—"}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-[var(--surface-elevated)] p-2.5 ring-1 ring-[var(--border-hairline)]">
                    <dt className="flex items-center justify-center gap-1 text-[13px] font-bold text-[var(--text-secondary)]">
                      <CalendarX2 className="h-3.5 w-3.5" /> الغياب
                    </dt>
                    <dd className="text-base font-extrabold ltr-num">{st.absences ?? "—"}</dd>
                  </div>
                  <div className="rounded-2xl bg-[var(--surface-elevated)] p-2.5 ring-1 ring-[var(--border-hairline)]">
                    <dt className="flex items-center justify-center gap-1 text-[13px] font-bold text-[var(--text-secondary)]">
                      <ClipboardList className="h-3.5 w-3.5" /> الخطة
                    </dt>
                    <dd className="text-[13px] font-extrabold leading-6">{plan.label}</dd>
                  </div>
                </dl>

                <div className="mt-auto grid grid-cols-2 gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(st)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-btn bg-navy-900 px-4 text-base font-extrabold text-white transition hover:bg-teal-600"
                  >
                    <UserRoundSearch className="h-5 w-5" /> فتح الملف
                  </button>
                  {onOpenPlan && (
                    <button
                      type="button"
                      onClick={() => onOpenPlan(st)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 text-base font-extrabold transition hover:border-teal-600 hover:text-teal-700"
                    >
                      <ClipboardList className="h-5 w-5" /> خطة التحسين
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
