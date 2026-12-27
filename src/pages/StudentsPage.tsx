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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <Users className="h-6 w-6 text-teal-600" /> الطلاب
          </h2>
          <p className="mt-1 text-sm text-[#64748b]">
            اضغط على أي طالب لفتح ملفه الكامل — مرتبون بالأعلى خطورة.
          </p>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
          <input
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="ابحث بالاسم أو المعرّف أو الفصل…"
            className="w-72 rounded-btn border border-[#e5eaf1] bg-white py-2.5 pl-3 pr-10 text-sm outline-none transition focus:border-teal-600"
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
            className={`rounded-full px-4 py-1.5 text-xs font-bold ring-1 transition ${
              riskFilter === value
                ? "bg-navy-900 text-white ring-navy-900"
                : "bg-white text-[#64748b] ring-[#e5eaf1] hover:text-navy-900"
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
