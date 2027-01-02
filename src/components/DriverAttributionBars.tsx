import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { DriverAttribution } from "../types/api";
import { attributionLabelAr, featureLabelAr, valueLabelAr } from "../lib/arabic";

interface DriverAttributionBarsProps {
  drivers: DriverAttribution[];
  title?: string;
}

export function DriverAttributionBars({
  drivers,
  title = "أهم العوامل التفسيرية المحلية للخطورة والحماية",
}: DriverAttributionBarsProps) {
  if (!drivers.length) {
    return null;
  }

  const maxAbs = Math.max(
    ...drivers.map((d) => Math.abs(d.contribution)),
    0.0001
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-zinc-900">{title}</h3>
        <span className="text-[13px] text-slate-500">
          {attributionLabelAr(drivers[0]?.attribution_method)}
          {drivers[0]?.attribution_unit
            ? ` (${attributionLabelAr(drivers[0].attribution_unit)})`
            : ""}
        </span>
      </div>
      <div className="space-y-3">
        {drivers.map((d) => {
          const isRisk = d.direction === "increases_risk";
          const widthPct = Math.min(100, Math.max(8, (Math.abs(d.contribution) / maxAbs) * 100));
          return (
            <div key={`${d.feature}-${String(d.raw_value)}`} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  {isRisk ? (
                    <ArrowUpRight className="h-4 w-4 text-rose-600" />
                  ) : (
                    <ArrowDownRight className="h-4 w-4 text-emerald-600" />
                  )}
                  <span>{d.label_ar}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[13px] text-slate-600 ltr-num">
                    {featureLabelAr(d.feature)}: {valueLabelAr(d.raw_value)}
                  </span>
                </div>
                <span
                  className={`ltr-num font-bold ${
                    isRisk ? "text-rose-700" : "text-emerald-700"
                  }`}
                >
                  {d.contribution >= 0 ? "+" : ""}
                  {d.contribution.toFixed(4)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${
                    isRisk ? "bg-rose-500" : "bg-emerald-500"
                  }`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
