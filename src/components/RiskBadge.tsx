import type { RiskLevel } from "../types/api";

interface RiskBadgeProps {
  level: RiskLevel;
  percent?: number;
}

const LABELS: Record<RiskLevel, string> = {
  High: "خطورة مرتفعة",
  Medium: "خطورة متوسطة",
  Low: "خطورة منخفضة",
};

const STYLES: Record<RiskLevel, string> = {
  High: "pill-danger border",
  Medium: "pill-warning border",
  Low: "pill-success border",
};

export function RiskBadge({ level, percent }: RiskBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${STYLES[level]}`}
    >
      <span>{LABELS[level]}</span>
      {typeof percent === "number" && (
        <span className="ltr-num font-extrabold">({percent.toFixed(1)}%)</span>
      )}
    </span>
  );
}
