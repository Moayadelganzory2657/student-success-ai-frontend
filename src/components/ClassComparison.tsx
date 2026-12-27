import { useMemo } from "react";
import { BarChart3 } from "lucide-react";
import { StatusPill, studentClass } from "./widgets";
import type { CohortStudentItem } from "../types/api";
import { classLabelAr, isRiskLevel } from "../lib/arabic";

interface ClassRow {
  className: string;
  count: number;
  avgRisk: number;
  high: number;
  medium: number;
  low: number;
}

/** Per-class comparison: table + average-risk bars, from the visible cohort. */
export function ClassComparison({ cohortStudents }: { cohortStudents: CohortStudentItem[] }) {
  const rows = useMemo<ClassRow[]>(() => {
    const map = new Map<string, CohortStudentItem[]>();
    for (const st of cohortStudents) {
      if (st.source_origin === "sample") continue;
      const cls = studentClass(st);
      const list = map.get(cls) ?? [];
      list.push(st);
      map.set(cls, list);
    }
    return Array.from(map.entries())
      .map(([className, students]) => ({
        className,
        count: students.length,
        avgRisk:
          students.reduce((sum, s) => sum + s.risk_percent, 0) / Math.max(1, students.length),
        high: students.filter((s) => isRiskLevel(s.risk_level, "High")).length,
        medium: students.filter((s) => isRiskLevel(s.risk_level, "Medium")).length,
        low: students.filter((s) => isRiskLevel(s.risk_level, "Low")).length,
      }))
      .sort((a, b) => b.avgRisk - a.avgRisk);
  }, [cohortStudents]);

  if (!rows.length) return null;
  const maxAvg = Math.max(1, ...rows.map((r) => r.avgRisk));

  return (
    <section className="editorial-card p-5">
      <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-navy-900">
        <BarChart3 className="h-5 w-5 text-teal-600" /> مقارنة الفصول
      </h3>
      <p className="mb-4 text-xs text-[#64748b]">
        متوسط مؤشر الخطورة وعدد الحالات العالية لكل فصل — مرتبة من الأعلى خطورة.
      </p>

      <div className="space-y-3">
        {rows.map((row) => (
          <div key={row.className} className="flex items-center gap-3">
            <span className="w-24 shrink-0 truncate text-sm font-extrabold text-navy-900">
              {classLabelAr(row.className)}
            </span>
            <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`risk-bar-fill h-full rounded-full ${
                  row.avgRisk >= 65
                    ? "bg-rose-500"
                    : row.avgRisk >= 35
                      ? "bg-amber-500"
                      : "bg-teal-600"
                }`}
                style={{ width: `${(row.avgRisk / maxAvg) * 100}%` }}
              />
            </div>
            <span className="w-16 shrink-0 text-sm font-extrabold text-navy-900 ltr-num">
              {row.avgRisk.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>

      <div className="mt-5 overflow-x-auto rounded-card border border-[#e5eaf1]">
        <table className="w-full text-right text-[13px]">
          <thead>
            <tr className="border-b border-[#e5eaf1] bg-[#f5f7fb] text-[#64748b]">
              <th className="px-4 py-2.5 font-bold">الفصل</th>
              <th className="px-4 py-2.5 font-bold">عدد الطلاب</th>
              <th className="px-4 py-2.5 font-bold">متوسط الخطورة</th>
              <th className="px-4 py-2.5 font-bold">خطورة عالية</th>
              <th className="px-4 py-2.5 font-bold">متوسطة</th>
              <th className="px-4 py-2.5 font-bold">منخفضة</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.className} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-2.5 font-extrabold text-navy-900">{classLabelAr(row.className)}</td>
                <td className="px-4 py-2.5 font-bold ltr-num">{row.count}</td>
                <td className="px-4 py-2.5 font-bold ltr-num">{row.avgRisk.toFixed(1)}%</td>
                <td className="px-4 py-2.5">
                  <StatusPill tone={row.high > 0 ? "rose" : "mint"}>{row.high}</StatusPill>
                </td>
                <td className="px-4 py-2.5 font-bold ltr-num">{row.medium}</td>
                <td className="px-4 py-2.5 font-bold ltr-num">{row.low}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
