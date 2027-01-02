import { BRAND } from "../lib/brand";

/**
 * شعار «سند»: كتاب مفتوح يحتضنه قوس داعم (السند) تعلوه نجمة نجاح
 * وشعاع اكتشاف مبكر. نفس هندسة public/logo.svg والأيقونات وتقرير PDF.
 */
export function LogoMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      className={className}
      role="img"
      aria-label={BRAND.name}
      focusable="false"
    >
      <defs>
        <clipPath id="sanad-logo-clip">
          <rect x="16" y="16" width="480" height="480" rx="112" />
        </clipPath>
        <linearGradient id="sanad-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#16365f" />
          <stop offset="1" stopColor="#102b55" />
        </linearGradient>
      </defs>
      <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#sanad-logo-bg)" />
      <g clipPath="url(#sanad-logo-clip)">
        <circle cx="408" cy="104" r="156" fill="#7860d8" opacity="0.2" />
        <circle cx="84" cy="438" r="138" fill="#18a6a0" opacity="0.18" />
        <polygon points="256,198 194,322 318,322" fill="#7860d8" opacity="0.45" />
        <path
          d="M256 300 C212 270 162 262 112 276 L112 392 C162 378 212 386 256 416 Z"
          fill="#ffffff"
        />
        <path
          d="M256 300 C300 270 350 262 400 276 L400 392 C350 378 300 386 256 416 Z"
          fill="#d7e6f8"
        />
        <path d="M256 300 L256 416" stroke="#102b55" strokeWidth="10" strokeLinecap="round" />
        <g strokeLinecap="round" strokeWidth="13" fill="none">
          <path d="M142 312 C178 302 210 306 236 320" stroke="#18a6a0" />
          <path d="M142 344 C178 334 210 338 236 352" stroke="#2867c7" opacity="0.65" />
          <path d="M276 320 C302 306 334 302 370 312" stroke="#18a6a0" />
          <path d="M276 352 C302 338 334 334 370 344" stroke="#2867c7" opacity="0.65" />
        </g>
        <path
          d="M92 418 Q256 502 420 418"
          fill="none"
          stroke="#f3b544"
          strokeWidth="30"
          strokeLinecap="round"
        />
        <polygon
          points="256,84 271.3,127 316.9,128.2 280.7,156 293.6,199.8 256,174 218.4,199.8 231.3,156 195.1,128.2 240.7,127"
          fill="#f3b544"
        />
      </g>
    </svg>
  );
}

/** اللوجو مع الاسم والشعار — للشريط الجانبي وشاشات الدخول والتحقق. */
export function LogoLockup({
  markClassName = "h-10 w-10",
  nameClassName = "text-base",
  showTagline = true,
  centered = false,
  light = false,
}: {
  markClassName?: string;
  nameClassName?: string;
  showTagline?: boolean;
  centered?: boolean;
  /** On navy/dark surfaces: white name, pale teal tagline. */
  light?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-3 ${centered ? "flex-col text-center" : ""}`}
    >
      <LogoMark className={`${markClassName} shrink-0`} />
      <span className="min-w-0">
        <span
          className={`block truncate font-display font-extrabold ${
            light ? "text-white" : "text-navy-900 dark:text-white"
          } ${nameClassName}`}
        >
          {BRAND.name}
        </span>
        {showTagline && (
          <span
            className={`hidden truncate text-[13px] font-semibold min-[480px]:block ${
              light ? "text-teal-100" : "text-teal-700 dark:text-teal-200"
            }`}
          >
            {BRAND.tagline}
          </span>
        )}
      </span>
    </span>
  );
}
