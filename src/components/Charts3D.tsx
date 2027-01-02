import { useRef, useState, type ReactNode } from "react";

/** Real CSS-3D charts: bars are three-faced prisms (front/top/side) inside
 *  a perspective scene that tilts toward the pointer; the donut is layered
 *  with offset depth rings and tilts in 3D. No chart library, RTL-safe. */

export interface Bar3DItem {
  label: string;
  value: number;
  /** Front-face color; top/side faces derive via brightness filters. */
  color: string;
  hint?: string;
}

export function TiltScene({
  children,
  className = "",
  maxTilt = 7,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  return (
    <div
      ref={ref}
      className={`sanad-scene3d ${className}`}
      onMouseMove={(e) => {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        // RTL: pointer on the visual right should tilt the scene right.
        setTilt({ x: -py * maxTilt, y: px * maxTilt });
      }}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
    >
      <div
        className="sanad-tilt3d"
        style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
      >
        {children}
      </div>
    </div>
  );
}

export function Bar3DChart({
  items,
  height = 190,
  unit = "",
  ariaLabel,
}: {
  items: Bar3DItem[];
  height?: number;
  unit?: string;
  ariaLabel: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <TiltScene>
      <div
        role="img"
        aria-label={`${ariaLabel}: ${items.map((i) => `${i.label} ${i.value}${unit}`).join("، ")}`}
        className="sanad-bars3d"
        style={{ height }}
      >
        {items.map((item, idx) => {
          const h = Math.max(4, Math.round((item.value / max) * (height - 64)));
          return (
            <div key={`${item.label}-${idx}`} className="sanad-bar3d-col" title={item.hint ?? item.label}>
              <span className="sanad-bar3d-value ltr-num">
                {item.value}
                {unit}
              </span>
              <div className="sanad-bar3d" style={{ height: h }}>
                <span className="sanad-bar3d-face sanad-bar3d-front" style={{ background: `linear-gradient(180deg, ${item.color}, ${item.color}cc)` }} />
                <span className="sanad-bar3d-face sanad-bar3d-side" style={{ background: item.color }} />
                <span className="sanad-bar3d-face sanad-bar3d-top" style={{ background: item.color }} />
                <span className="sanad-bar3d-glint" aria-hidden />
              </div>
              <span className="sanad-bar3d-label">{item.label}</span>
            </div>
          );
        })}
        <span className="sanad-bars3d-floor" aria-hidden />
      </div>
    </TiltScene>
  );
}

export interface Donut3DSegment {
  label: string;
  value: number;
  color: string;
}

export function Donut3D({
  segments,
  centerValue,
  centerLabel,
  size = 190,
}: {
  segments: Donut3DSegment[];
  centerValue: string;
  centerLabel: string;
  size?: number;
}) {
  const total = Math.max(1, segments.reduce((a, s) => a + s.value, 0));
  const r = 62;
  const C = 2 * Math.PI * r;
  let acc = 0;
  const arcs = segments.map((seg) => {
    const len = (seg.value / total) * C;
    const arc = { ...seg, len, offset: acc };
    acc += len;
    return arc;
  });
  const ring = (dy: number, opacity: number, width: number) => (
    <g transform={`translate(0 ${dy})`} opacity={opacity}>
      {arcs.map((a) => (
        <circle
          key={`${a.label}-${dy}`}
          cx="80" cy="80" r={r} fill="none"
          stroke={a.color} strokeWidth={width}
          strokeDasharray={`${Math.max(a.len - 3, 0)} ${C - a.len + 3}`}
          strokeDashoffset={-a.offset}
          transform="rotate(-90 80 80)"
          className="sanad-donut-seg"
        />
      ))}
    </g>
  );
  return (
    <TiltScene className="shrink-0" maxTilt={10}>
      <svg
        viewBox="0 0 160 172"
        style={{ width: size, height: size * 1.075 }}
        role="img"
        aria-label={`${centerLabel}: ${segments.map((s) => `${s.label} ${s.value}`).join("، ")}`}
        className="sanad-donut3d"
      >
        <ellipse cx="80" cy="158" rx="58" ry="9" fill="rgba(16,43,85,0.18)" />
        {ring(10, 0.35, 22)}
        {ring(6, 0.55, 22)}
        {ring(3, 0.8, 22)}
        {ring(0, 1, 22)}
        <text x="80" y="78" textAnchor="middle" className="fill-current font-display text-[27px] font-extrabold">
          {centerValue}
        </text>
        <text x="80" y="100" textAnchor="middle" className="fill-current text-[13px] font-bold opacity-70">
          {centerLabel}
        </text>
      </svg>
    </TiltScene>
  );
}
