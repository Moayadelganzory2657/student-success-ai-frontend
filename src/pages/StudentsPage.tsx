import { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import {
  StudentTable,
  studentClass,
  studentName,
} from "../components/widgets";
import type { CohortStudentItem } from "../types/api";
import { isRiskLevel, normalizeRiskLevel } from "../lib/arabic";

interface StudentsPageProps {
  cohortStudents: CohortStudentItem[];
  searchQuery: string;
  onOpenProfile: (student: CohortStudentItem) => void;
  onOpenPlan?: (student: CohortStudentItem) => void;
}

/** Students page (sidebar proposal): full student table + search + risk filter. */
export function StudentsPage({
  cohortStudents,
  searchQuery,
  onOpenProfile,
  onOpenPlan,
}: StudentsPageProps) {
  const [localQuery, setLocalQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<"all" | "High" | "Medium" | "Low">("all");
  const query = (localQuery || searchQuery).trim().toLowerCase();

  const students = useMemo(
    () =>
      cohortStudents
        .filter((s) => s.source_origin !== "sample")
        .filter((s) => riskFilter === "all" || normalizeRiskLevel(s.risk_level) === riskFilter)
        .filter(
          (s) =>
            !query ||
            studentName(s).toLowerCase().includes(query) ||
            s.student_id.toLowerCase().includes(query) ||
            studentClass(s).toLowerCase().includes(query)
        )
        .slice()
        .sort((a, b) => b.risk_probability - a.risk_probability),
    [cohortStudents, query, riskFilter]
  );

  const counts = {
    all: cohortStudents.filter((s) => s.source_origin !== "sample").length,
    High: cohortStudents.filter((s) => isRiskLevel(s.risk_level, "High")).length,
    Medium: cohortStudents.filter((s) => isRiskLevel(s.risk_level, "Medium")).length,
    Low: cohortStudents.filter((s) => isRiskLevel(s.risk_level, "Low")).length,
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-3 font-display text-3xl font-extrabold">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-teal-600 text-white shadow-glow"><Users className="h-6 w-6" /></span> الطلاب
          </h2>
          <p className="mt-2 text-base font-semibold text-[var(--text-secondary)]">
            اضغط على أي طالب لفتح ملفه الكامل — مرتبون بالأعلى خطورة.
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

      <div className="flex flex-wrap gap-2" role="group" aria-label="تصفية حسب الخطورة">
        {(
          [
            ["all", `الكل (${counts.all})`],
            ["High", `خطورة عالية (${counts.High})`],
            ["Medium", `متوسطة (${counts.Medium})`],
            ["Low", `منخفضة (${counts.Low})`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={riskFilter === value}
            onClick={() => setRiskFilter(value)}
            className={`min-h-[48px] rounded-full px-5 py-2 text-base font-extrabold ring-1 transition ${
              riskFilter === value
                ? "bg-navy-900 text-white ring-navy-900"
                : "bg-[var(--surface-card)] text-[var(--text-secondary)] ring-[var(--border-hairline)] hover:text-[var(--text-primary)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <StudentTable students={students} onOpenProfile={onOpenProfile} onOpenPlan={onOpenPlan} />
    </div>
  );
}
