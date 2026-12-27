import { normalizeRiskLevel, RISK_LABELS_AR } from "../lib/arabic";
import type { RiskLevel } from "../types/api";

interface RiskBadgeProps {
  /** Canonical "High" | "Medium" | "Low", but any casing / Arabic label
   *  coming from the API or sheet is normalized before display. */
  level: RiskLevel | string;
  percent?: number;
}

const STYLES: Record<RiskLevel, string> = {
  High: "pill-danger border",
  Medium: "pill-warning border",
  Low: "pill-success border",
};

export function RiskBadge({ level, percent }: RiskBadgeProps) {
  const normalized = normalizeRiskLevel(level);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
        normalized ? STYLES[normalized] : "pill-warning border"
      }`}
    >
      <span>{normalized ? `خطورة ${RISK_LABELS_AR[normalized]}` : "خطورة غير محددة"}</span>
      {typeof percent === "number" && (
        <span className="ltr-num font-extrabold">({percent.toFixed(1)}%)</span>
      )}
    </span>
  );
}
