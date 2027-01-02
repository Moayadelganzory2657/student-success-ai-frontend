import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpenCheck,
  ClipboardList,
  FileText,
  Gauge,
  GraduationCap,
  LineChart,
  LogIn,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { LogoLockup, LogoMark } from "../components/Logo";
import { Reveal, useParallaxScene } from "../components/motion";
import { BRAND } from "../lib/brand";

const LOGIN_HASH = "#/login";

/** Animated holographic trend line (draw-in) used in glass chips/features. */
function TrendChart({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 84" className={className} role="img" aria-label="منحنى تحسّن أداء طالب عبر الفصل">
      <defs>
        <linearGradient id="sanad-trend" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#2867c7" />
          <stop offset="60%" stopColor="#18a6a0" />
          <stop offset="100%" stopColor="#f3b544" />
        </linearGradient>
        <linearGradient id="sanad-trend-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#18a6a0" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#18a6a0" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[18, 42, 66].map((y) => (
        <line key={y} x1="4" x2="216" y1={y} y2={y} stroke="currentColor" strokeOpacity="0.14" strokeDasharray="3 5" />
      ))}
      <path d="M6 72 C40 68 58 56 84 58 C112 60 128 40 156 34 C182 28 198 16 214 8 L214 80 L6 80 Z" fill="url(#sanad-trend-fill)" />
      <path
        d="M6 72 C40 68 58 56 84 58 C112 60 128 40 156 34 C182 28 198 16 214 8"
        fill="none"
        stroke="url(#sanad-trend)"
        strokeWidth="3.5"
        strokeLinecap="round"
        pathLength={1}
        className="chart-line-draw"
      />
      <circle cx="214" cy="8" r="5" fill="#f3b544" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

const RISK_TARGET = 0.72;
const RISK_BARS = [
  { label: "تراجع الدرجات", value: 82, color: "#b91c1c" },
  { label: "تكرار الغياب", value: 64, color: "#e5a52e" },
  { label: "قلة وقت المذاكرة", value: 47, color: "#2867c7" },
];

/** teal → gold → red as the degree rises. */
function riskColor(t: number): string {
  const stops: Array<[number, [number, number, number]]> = [
    [0, [24, 166, 160]],
    [0.55, [243, 181, 68]],
    [0.9, [220, 38, 38]],
  ];
  const clamped = Math.min(0.9, Math.max(0, t));
  for (let i = 1; i < stops.length; i++) {
    if (clamped <= stops[i][0]) {
      const [t0, c0] = stops[i - 1];
      const [t1, c1] = stops[i];
      const f = (clamped - t0) / (t1 - t0);
      const c = c0.map((v, j) => Math.round(v + (c1[j] - v) * f));
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    }
  }
  return "rgb(220,38,38)";
}

/**
 * Animated risk gauge + factor bars (illustrative example).
 * CONTINUOUS living loop (Moayad 2026-12-31: «تتحرك باستمرار مش مره بس»):
 * every 7s cycle the needle springs up to the degree with overshoot, then
 * breathes ±3.5% around it while the arc glow pulses, then re-sweeps.
 * Pauses off-screen, resumes on return. Reduced motion: final state shown
 * immediately — visibility is never gated.
 */
function RiskFactorsPanel() {
  const [value, setValue] = useState(0);
  const [settled, setSettled] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setValue(RISK_TARGET);
      setSettled(true);
      return;
    }
    let visible = false;
    let start = 0;
    const CYCLE = 7; // seconds per living loop
    const SWEEP = 2.4; // spring sweep portion
    const tick = (now: number) => {
      if (!visible) return;
      const s = ((now - start) / 1000) % CYCLE;
      let v: number;
      if (s < SWEEP) {
        // Damped spring: overshoots, oscillates, settles at the degree.
        v = RISK_TARGET * (1 - Math.exp(-2.6 * s) * Math.cos(6.5 * s));
        setSettled(s > 1.6);
      } else {
        // Breathing oscillation around the degree, easing back to it
        // before the next re-sweep so the loop has no jump.
        const b = s - SWEEP;
        const envelope = Math.min(1, b / 0.6) * Math.min(1, (CYCLE - s) / 0.8);
        v = RISK_TARGET + 0.035 * envelope * Math.sin(b * 2.4);
        setSettled(true);
      }
      setValue(Math.max(0, Math.min(0.95, v)));
      rafRef.current = requestAnimationFrame(tick);
    };
    const startLoop = () => {
      if (visible) return;
      visible = true;
      start = performance.now();
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    const stopLoop = () => {
      visible = false;
      cancelAnimationFrame(rafRef.current);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) startLoop();
          else stopLoop();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    // Fallback: never sit at 0% if the observer fails to fire.
    const fallback = window.setTimeout(() => {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) startLoop();
    }, 700);
    return () => {
      io.disconnect();
      window.clearTimeout(fallback);
      stopLoop();
    };
  }, []);

  const color = riskColor(value);
  const angle = -90 + Math.min(1, Math.max(0, value)) * 180;
  const progress = Math.min(1, value / RISK_TARGET);
  const glow = 1 + value * 5;

  return (
    <div ref={rootRef} className="relative mt-6 grid items-center gap-8 sm:grid-cols-2">
      <div className="relative">
        <svg viewBox="0 0 120 74" className="w-full" role="img" aria-label="مقياس مؤشر خطورة التعثر">
          <path d="M10 66 A52 52 0 0 1 110 66" fill="none" stroke="#e5eaf1" strokeWidth="11" strokeLinecap="round" />
          <path
            d="M10 66 A52 52 0 0 1 110 66"
            fill="none"
            stroke={color}
            strokeWidth="11"
            strokeLinecap={value > 0.02 ? "round" : "butt"}
            pathLength={1}
            strokeDasharray={`${Math.min(1, Math.max(0, value))} 1`}
            className={settled ? "gauge-arc-pulse" : undefined}
            style={{ filter: `drop-shadow(0 0 ${glow}px ${color})` }}
          />
          <g transform={`rotate(${angle} 60 66)`}>
            <line x1="60" y1="66" x2="60" y2="24" stroke="#102b55" strokeWidth="4" strokeLinecap="round" />
          </g>
          <circle cx="60" cy="66" r="6" fill="#102b55" />
          <circle cx="60" cy="66" r="2.6" fill={color} />
        </svg>
        <p className="mt-1 text-center text-2xl font-extrabold" style={{ color }}>
          <span className="ltr-num">{Math.round(value * 100)}%</span>
        </p>
      </div>
      <ul className="space-y-4">
        {RISK_BARS.map((bar, i) => {
          const local = Math.min(1, Math.max(0, progress * 1.25 - i * 0.12));
          return (
            <li key={bar.label}>
              <span className="mb-1.5 flex items-center justify-between text-sm font-bold">
                {bar.label}
                <span className="ltr-num text-[var(--text-secondary)]">{Math.round(bar.value * local)}%</span>
              </span>
              <span className="block h-3 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                <span
                  className={`block h-full rounded-full ${settled ? "gauge-bar-shimmer" : ""}`}
                  style={{
                    width: `${bar.value * local}%`,
                    background: bar.color,
                    boxShadow: settled ? `0 0 8px ${bar.color}66` : undefined,
                    animationDelay: `${i * 0.7}s`,
                  }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function OrbitArcs({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 600" className={className} aria-hidden="true">
      <g fill="none">
        <circle cx="300" cy="300" r="272" stroke="#18a6a0" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 10" />
        <circle cx="300" cy="300" r="218" stroke="#f3b544" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="2 8" />
        <ellipse cx="300" cy="300" rx="292" ry="150" stroke="#7860d8" strokeOpacity="0.35" strokeWidth="1.5" transform="rotate(-18 300 300)" />
      </g>
      <circle cx="300" cy="28" r="7" fill="#f3b544" />
      <circle cx="518" cy="300" r="5" fill="#18a6a0" />
      <circle cx="86" cy="452" r="4" fill="#7860d8" />
    </svg>
  );
}


const FEATURES = [
  {
    icon: Gauge,
    title: "إنذار مبكر قبل التعثر",
    body: "يقرأ سند درجات الطالب وحضوره، ويحوّلها إلى مؤشر خطورة واضح مع سبب التنبيه، فيصل المرشد إلى الطالب المحتاج للدعم مبكرًا.",
    points: ["تنبيه مبكر قبل تفاقم التراجع", "سبب التنبيه مكتوب بالعربية", "الأولوية للأكثر احتياجًا"],
  },
  {
    icon: ClipboardList,
    title: "خطط تحسين وتدخلات موجّهة",
    body: "لكل طالب محتاج خطة تحسين بسيطة ومتابعة أسبوعية، مع سجل يوثّق ما تم ونتيجته.",
    points: ["إجراءات أول 48 ساعة", "معالم متابعة على مدى 3 أسابيع", "سجل تدخلات وأثرها"],
  },
  {
    icon: FileText,
    title: "تقارير جاهزة لكل دور",
    body: "تقرير شهري وملف لكل طالب، وكل مستخدم — إدارة أو مرشد أو معلم أو ولي أمر — يرى ما يخصه فقط.",
    points: ["4 أدوار بصلاحيات منفصلة", "تقارير عربية جاهزة للمشاركة", "ولي الأمر يرى ابنه فقط"],
  },
];

const STEPS = [
  {
    icon: BookOpenCheck,
    title: "جمع البيانات",
    body: "تُدخل بيانات الطلاب يدويًا أو بملف أو من جداول بيانات جوجل، بمعرّفات تحفظ الخصوصية.",
  },
  {
    icon: Sparkles,
    title: "التحليل والتنبؤ",
    body: "يحسب النظام مؤشر خطورة لكل طالب ويوضح أهم أسبابه بالعربية.",
  },
  {
    icon: Target,
    title: "التدخل والتوجيه",
    body: "يبدأ المرشد خطة التحسين، وتُتابَع النتيجة أسبوعيًا في ملف الطالب.",
  },
];

type Founder = { name: string; role: string; video: string; poster: string };

/**
 * Sequential founder videos: the most-visible card is ACTIVE and plays;
 * scrolling to the next pauses the previous with a distinctive transition
 * (scale down + fade + blur) while the new one scales up with a glow ring.
 * Browser truth: audible autoplay before any user interaction is blocked by
 * Chrome/Android policy and cannot be bypassed — so videos start muted, and
 * the FIRST interaction anywhere on the page (tap/click/key) automatically
 * unmutes the active video from the start, no button press needed. The
 * «اسمع الترحيب» button remains as fallback / manual mute.
 */
function FounderCard({
  founder, index, active, unlocked, manualMute, onToggleSound, registerCard, registerVideo,
}: {
  founder: Founder; index: number; active: boolean; unlocked: boolean;
  manualMute: boolean; onToggleSound: (index: number) => void;
  registerCard: (index: number, el: HTMLElement | null) => void;
  registerVideo: (index: number, el: HTMLVideoElement | null) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const flip = index % 2 === 1;
  const audible = active && unlocked && !manualMute;

  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    registerVideo(index, el);
    if (el) { el.muted = true; el.defaultMuted = true; el.volume = 1; }
  }, [index, registerVideo]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!active) { video.pause(); video.muted = true; return; }
    video.volume = 1;
    video.muted = !audible;
    if (audible) { try { video.currentTime = 0; } catch { /* not ready */ } }
    void video.play().catch(() => {
      // Never silently re-mute after unlock: start muted only to satisfy
      // policy, then immediately restore sound once playback is running.
      video.muted = true;
      void video.play().then(() => {
        if (audible) { video.muted = false; video.volume = 1; }
      }).catch(() => {});
    });
  }, [active, audible]);

  return (
    <article
      ref={(el) => registerCard(index, el)}
      data-founder-index={index}
      data-active={active ? "true" : "false"}
      className={`founder-card editorial-card grid overflow-hidden sm:grid-cols-[minmax(0,380px)_1fr] ${flip ? "sm:[direction:ltr]" : ""} ${active ? "founder-card-active" : "founder-card-inactive"}`}
    >
      <div className="founder-video-wrap relative [direction:rtl]">
        <video
          ref={attachVideo}
          src={founder.video}
          poster={founder.poster}
          width={720}
          height={900}
          preload="auto"
          autoPlay
          muted
          loop
          playsInline
          onClick={() => onToggleSound(index)}
          aria-label={`فيديو ترحيبي — ${founder.name}`}
          className="aspect-[4/5] w-full cursor-pointer bg-[#f4f4f2] object-cover"
        />
        {active && !unlocked && (
          <button
            type="button"
            onClick={() => onToggleSound(index)}
            className="absolute left-1/2 top-5 inline-flex min-h-[56px] -translate-x-1/2 animate-pulse items-center gap-2 whitespace-nowrap rounded-full bg-navy-900/95 px-6 text-lg font-extrabold text-white shadow-2xl ring-4 ring-teal-400/60"
          >
            <Volume2 className="h-6 w-6" aria-hidden />
            اضغط لتشغيل الصوت
          </button>
        )}
        <button
          type="button"
          onClick={() => onToggleSound(index)}
          aria-pressed={audible}
          aria-label={audible ? `كتم صوت ${founder.name}` : `سماع ترحيب ${founder.name}`}
          className="absolute bottom-5 right-5 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white/95 px-5 text-base font-extrabold text-navy-900 shadow-lg transition hover:scale-[1.03]"
        >
          {audible ? <VolumeX className="h-5 w-5" aria-hidden /> : <Volume2 className="h-5 w-5" aria-hidden />}
          {audible ? "اكتم الصوت" : "اسمع الترحيب"}
        </button>
      </div>
      <div className="flex flex-col justify-center p-7 text-center [direction:rtl] sm:p-10 sm:text-right">
        <h3 className="font-display text-3xl font-extrabold text-navy-900 dark:text-white">{founder.name}</h3>
        <p className="mt-3 text-lg leading-[1.85] text-[var(--text-secondary)]">{founder.role}</p>
      </div>
    </article>
  );
}

function FoundersVideos({ founders }: { founders: Founder[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const [manualMute, setManualMute] = useState(false);
  const ratiosRef = useRef<number[]>(founders.map(() => 0));
  const cardsRef = useRef<(HTMLElement | null)[]>([]);
  const videosRef = useRef<(HTMLVideoElement | null)[]>([]);
  const activeRef = useRef(0);
  const unlockedRef = useRef(false);
  const manualMuteRef = useRef(false);
  const unlockedAtRef = useRef(0);

  const registerCard = useCallback((index: number, el: HTMLElement | null) => {
    cardsRef.current[index] = el;
  }, []);
  const registerVideo = useCallback((index: number, el: HTMLVideoElement | null) => {
    videosRef.current[index] = el;
  }, []);

  // Synchronous unlock INSIDE the gesture handler: setState+effect runs too
  // late and Chrome rejects audible play() outside the gesture, which used
  // to silently re-mute. Here we unmute+play the active video immediately.
  const unlockNow = useCallback(() => {
    if (unlockedRef.current) return;
    unlockedRef.current = true;
    unlockedAtRef.current = Date.now();
    manualMuteRef.current = false;
    setUnlocked(true);
    setManualMute(false);
    const video = videosRef.current[activeRef.current];
    if (video) {
      video.muted = false;
      video.volume = 1;
      try { video.currentTime = 0; } catch { /* not ready */ }
      void video.play().catch(() => {
        video.muted = true;
        void video.play().then(() => { video.muted = false; video.volume = 1; }).catch(() => {});
      });
    }
  }, []);

  useEffect(() => {
    window.addEventListener("pointerdown", unlockNow);
    window.addEventListener("touchstart", unlockNow, { passive: true });
    window.addEventListener("click", unlockNow);
    window.addEventListener("keydown", unlockNow);
    return () => {
      window.removeEventListener("pointerdown", unlockNow);
      window.removeEventListener("touchstart", unlockNow);
      window.removeEventListener("click", unlockNow);
      window.removeEventListener("keydown", unlockNow);
    };
  }, [unlockNow]);

  // Most-visible card wins; previous pauses with transition.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.founderIndex ?? -1);
          if (idx >= 0) ratiosRef.current[idx] = entry.intersectionRatio;
        }
        let best = -1, bestRatio = 0.3;
        ratiosRef.current.forEach((r, i) => { if (r > bestRatio) { bestRatio = r; best = i; } });
        if (best >= 0 && best !== activeRef.current) {
          activeRef.current = best;
          manualMuteRef.current = false;
          setManualMute(false);
          setActiveIndex(best);
        }
      },
      { threshold: [0, 0.15, 0.3, 0.5, 0.7, 0.9, 1] }
    );
    cardsRef.current.forEach((el) => { if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, [founders.length]);

  const onToggleSound = useCallback((index: number) => {
    // pointerdown already unlocked on this same tap; the following click
    // must not toggle sound back off.
    if (Date.now() - unlockedAtRef.current < 800 && index === activeRef.current) return;
    // First tap ever = unlock + sound ON (old bug: it toggled manualMute ON).
    if (!unlockedRef.current) {
      activeRef.current = index;
      setActiveIndex(index);
      unlockNow();
      return;
    }
    if (index !== activeRef.current) {
      activeRef.current = index;
      manualMuteRef.current = false;
      setManualMute(false);
      setActiveIndex(index);
      const video = videosRef.current[index];
      if (video) { video.muted = false; video.volume = 1; void video.play().catch(() => {}); }
      return;
    }
    const next = !manualMuteRef.current;
    manualMuteRef.current = next;
    setManualMute(next);
    const video = videosRef.current[index];
    if (video) {
      video.muted = next;
      video.volume = 1;
      if (!next) { try { video.currentTime = 0; } catch { /* noop */ } void video.play().catch(() => {}); }
    }
  }, [unlockNow]);

  return (
    <div className="mx-auto mt-12 grid max-w-5xl gap-8">
      {founders.map((f, i) => (
        <FounderCard
          key={f.name}
          founder={f}
          index={i}
          active={i === activeIndex}
          unlocked={unlocked}
          manualMute={manualMute}
          onToggleSound={onToggleSound}
          registerCard={registerCard}
          registerVideo={registerVideo}
        />
      ))}
    </div>
  );
}

export function LandingPage() {
  const sceneRef = useParallaxScene<HTMLDivElement>(6);

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <a href="#landing-main" className="skip-link">
        تخطي إلى المحتوى الرئيسي
      </a>

      {/* ===== Top navigation ===== */}
      <header className="no-print sticky top-0 z-40 border-b border-white/10 bg-navy-950/90 text-white backdrop-blur-md">
        <div className="mx-auto flex h-[72px] w-full max-w-shell items-center justify-between gap-4 px-5 sm:px-8 lg:px-16">
          <LogoLockup light markClassName="h-11 w-11" nameClassName="text-2xl" />
          <nav aria-label="أقسام الصفحة" className="hidden items-center gap-8 text-base font-bold lg:flex">
            <a href="#features" className="py-3 text-white/85 transition hover:text-white">المميزات</a>
            <a href="#how" className="py-3 text-white/85 transition hover:text-white">كيف يعمل سند؟</a>
            <a href="#roles" className="py-3 text-white/85 transition hover:text-white">لمن صُمم؟</a>
            <a href="#founders" className="py-3 text-white/85 transition hover:text-white">فريق المشروع</a>
          </nav>
          <a href={LOGIN_HASH} className="btn-primary shrink-0 px-4 text-sm sm:px-7 sm:text-base">
            <LogIn className="h-5 w-5 -scale-x-100" aria-hidden />
            تسجيل الدخول
          </a>
        </div>
      </header>

      <main id="landing-main">
        {/* ===== Hero ===== */}
        <section className="relative overflow-hidden bg-[#0a1e3d] text-white">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="anim-aurora absolute -top-40 left-[8%] h-[480px] w-[480px] rounded-full bg-teal-600/25 blur-[110px]" />
            <div className="anim-aurora absolute bottom-[-180px] right-[30%] h-[420px] w-[420px] rounded-full bg-ai-500/20 blur-[120px]" style={{ animationDelay: "-6s" }} />
            <div className="absolute right-[-120px] top-[-120px] h-[380px] w-[380px] rounded-full bg-gold-400/10 blur-[90px]" />
          </div>

          <div
            ref={sceneRef}
            className="scene-3d relative mx-auto grid w-full max-w-shell items-center gap-12 px-5 pb-24 pt-14 sm:px-8 lg:grid-cols-[5fr_7fr] lg:gap-10 lg:px-16 lg:pb-32 lg:pt-20"
          >
            {/* Copy (right in RTL) */}
            <div className="preserve-3d">
              <p className="anim-rise mb-5 inline-flex items-center gap-2 rounded-full border border-gold-400/50 bg-gold-400/15 px-4 py-1.5 text-sm font-extrabold text-gold-200">
                <GraduationCap className="h-4 w-4" aria-hidden />
                مشروع مادة الذكاء الاصطناعي
              </p>
              <h1
                className="anim-rise hero-display font-display font-extrabold"
              >
                سندٌ لكل طالب..
                <span className="relative block w-fit">
                  نحو النجاح
                  <svg aria-hidden viewBox="0 0 320 22" className="absolute -bottom-3 right-0 w-full" preserveAspectRatio="none">
                    <path d="M6 6 Q160 26 314 6" fill="none" stroke="#f3b544" strokeWidth="7" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
              <p
                className="anim-rise mt-6 max-w-[34rem] text-lg leading-[1.85] text-white/85"
                style={{ animationDelay: "70ms" }}
              >
                سند نظام ينبّه المدرسة مبكرًا إلى الطالب المعرّض للتعثر،
                بناءً على درجاته وحضوره. ثم يقترح خطة تحسين بسيطة ومتابعة
                أسبوعية حتى يعود الطالب إلى مساره.
              </p>
              <div className="anim-rise mt-9 flex flex-wrap items-center gap-4" style={{ animationDelay: "140ms" }}>
                <a href={LOGIN_HASH} className="btn-primary px-8 text-lg">
                  سجّل الدخول إلى سند
                  <ArrowLeft className="h-5 w-5" aria-hidden />
                </a>
                <a
                  href="#how"
                  className="inline-flex min-h-[52px] items-center gap-2 rounded-btn border border-white/30 bg-white/5 px-7 text-base font-extrabold text-white transition hover:bg-white/12"
                >
                  كيف يعمل سند؟
                </a>
              </div>
            </div>

            {/* Photo + 3D glass layers (left in RTL) */}
            <div className="preserve-3d relative">
              <OrbitArcs className="anim-orbit pointer-events-none absolute -top-16 left-1/2 w-[115%] max-w-none -translate-x-1/2 opacity-70" />
              <div data-depth="10" className="tilt-card relative overflow-hidden rounded-[28px] border border-white/20 shadow-lift transition-transform duration-300 ease-spring">
                <img
                  src="/assets/hero-students.webp"
                  srcSet="/assets/hero-students.webp 1680w"
                  sizes="(max-width: 1023px) 100vw, 58vw"
                  width={1680}
                  height={799}
                  alt="طلاب في حرم تعليمي حديث يتابعون مؤشرات نجاحهم على لوحة بيانات"
                  className="aspect-[16/10] w-full object-cover object-[32%_center] sm:aspect-[16/9]"
                  fetchPriority="high"
                />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950/45 via-transparent to-transparent" />
              </div>

              {/* Floating glass chips — anchored to frame edges, never over faces.
                  On mobile they dock below the photo instead. */}
              <div className="mt-5 grid grid-cols-2 gap-4 lg:contents">
                <div
                  data-depth="22"
                  className="glass-chip anim-float p-4 text-navy-900 transition-transform duration-300 ease-spring lg:absolute lg:-top-7 lg:left-2 lg:w-56"
                >
                  <p className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
                    <LineChart className="h-5 w-5 text-teal-700" aria-hidden />
                    مؤشر الانتظام الأسبوعي
                  </p>
                  <TrendChart className="mt-2 w-full text-navy-900" />
                  <p className="mt-1 flex items-center justify-between text-[13px] font-bold text-[#475569]"><span>مثال توضيحي</span><span className="rounded-full bg-[var(--tint-teal-bg)] px-2.5 py-0.5 font-extrabold text-[var(--tint-teal-text)]">مستقر</span></p>
                </div>
                <div
                  data-depth="18"
                  className="anim-float-slow rounded-[20px] border border-white/25 bg-navy-950/85 p-4 text-white shadow-lift backdrop-blur-md transition-transform duration-300 ease-spring lg:absolute lg:-bottom-8 lg:right-4 lg:w-64"
                  style={{ animationDelay: "-3s" }}
                >
                  <p className="flex items-center gap-2 text-sm font-extrabold">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ai-500/30 text-ai-200">
                      <Sparkles className="h-5 w-5" aria-hidden />
                    </span>
                    تنبيه مبكر — طالب افتراضي
                  </p>
                  <p className="mt-2 text-[13px] font-bold leading-relaxed text-white/80">
                    تراجع الحضور والدرجات معًا
                  </p>
                  <span className="mt-2 inline-block rounded-full bg-[var(--tint-gold-bg)] px-3 py-1 text-[13px] font-extrabold text-[var(--tint-gold-text)]">
                    تدخل مقترح خلال 48 ساعة
                  </span>
                </div>
              </div>
            </div>
          </div>

          <svg aria-hidden viewBox="0 0 1440 70" preserveAspectRatio="none" className="relative block h-[46px] w-full text-[var(--surface-canvas)] sm:h-[64px]">
            <path d="M0 70 C240 8 480 0 720 26 C960 52 1200 60 1440 14 L1440 70 Z" fill="currentColor" />
          </svg>
        </section>

        {/* ===== Features zig-zag ===== */}
        <section id="features" className="mx-auto w-full max-w-shell scroll-mt-24 px-5 py-10 sm:px-8 lg:px-16 lg:py-16">
          <Reveal className="max-w-3xl">
            <h2 className="font-display text-3xl font-extrabold sm:text-4xl">من البيانات إلى قرار تربوي</h2>
            <p className="mt-4 text-lg leading-[1.85] text-[var(--text-secondary)]">
              الفكرة بسيطة: من يحتاج الدعم؟ ولماذا؟ وما الخطوة التالية؟
            </p>
          </Reveal>

          <div className="mt-14 space-y-20 lg:space-y-28">
            {FEATURES.map((feature, index) => {
              const Icon = feature.icon;
              const visualFirst = index % 2 === 1;
              return (
                <div
                  key={feature.title}
                  className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14"
                >
                  <Reveal className={`lg:col-span-5 ${visualFirst ? "lg:order-2" : ""}`}>
                    <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-teal-600 text-white shadow-glow">
                      <Icon className="h-7 w-7" aria-hidden />
                    </span>
                    <h3 className="mt-6 font-display text-2xl font-extrabold sm:text-3xl">{feature.title}</h3>
                    <p className="mt-4 text-lg leading-[1.85] text-[var(--text-secondary)]">{feature.body}</p>
                    <ul className="mt-6 space-y-3">
                      {feature.points.map((point) => (
                        <li key={point} className="flex items-center gap-3 text-base font-bold">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700 dark:bg-teal-600/15 dark:text-teal-200">
                            <BookOpenCheck className="h-4 w-4" aria-hidden />
                          </span>
                          {point}
                        </li>
                      ))}
                    </ul>
                  </Reveal>

                  <Reveal delay={120} className={`lg:col-span-7 ${visualFirst ? "lg:order-1" : ""}`}>
                    {index === 1 ? (
                      <div className="scene-3d relative">
                        <div className="tilt-card overflow-hidden rounded-[28px] border border-[var(--border-hairline)] shadow-card">
                          <img
                            src="/assets/counselor-student.webp"
                            srcSet="/assets/counselor-student.webp 1400w"
                            sizes="(max-width: 1023px) 100vw, 56vw"
                            width={1400}
                            height={666}
                            loading="lazy"
                            alt="مرشدة ترافق طالبًا صاعدًا درجات الحرم التعليمي نحو ضوء النجاح"
                            className="aspect-[16/10] w-full object-cover object-[42%_center] sm:aspect-[16/9]"
                          />
                        </div>
                        <div className="glass-chip anim-float absolute -bottom-6 right-5 hidden items-center gap-3 p-4 text-navy-900 sm:flex">
                          <ClipboardList className="h-8 w-8 text-teal-700" aria-hidden />
                          <div>
                            <p className="text-base font-extrabold">خطة تحسين موجّهة</p>
                            <p className="text-[13px] font-bold text-[#475569]">إجراءات فورية ومتابعة أسبوعية</p>
                          </div>
                        </div>
                      </div>
                    ) : index === 0 ? (
                      <div className="editorial-card relative overflow-hidden p-6 sm:p-8">
                        <div aria-hidden className="absolute -left-16 -top-16 h-48 w-48 rounded-full bg-teal-600/10 blur-2xl" />
                        <p className="relative flex items-center gap-2 text-base font-extrabold">
                          <Gauge className="h-6 w-6 text-teal-700" aria-hidden />
                          مؤشر الخطورة وعوامله
                        </p>
                        <RiskFactorsPanel />
                        <p className="relative mt-6 text-sm leading-relaxed text-[var(--text-secondary)]">
                          مثال توضيحي لشكل العرض — تُحسب العوامل فعليًا من بيانات كل طالب.
                        </p>
                      </div>
                    ) : (
                      <div className="grid gap-5 sm:grid-cols-2">
                        {[
                          { icon: Users, title: "ملف طالب شامل", body: "درجات وتدخلات وملخص تنفيذي في صفحة واحدة واضحة." },
                          { icon: FileText, title: "تقرير شهري منسق", body: "PDF عربي جاهز للمشاركة مع ولي الأمر والإدارة." },
                          { icon: ShieldCheck, title: "صلاحيات دقيقة", body: "ولي الأمر يرى ابنه فقط، والمعلم يرى فصله فقط." },
                          { icon: BookOpenCheck, title: "قرار بشري أخير", body: "المؤشر مساعد فقط، والقرار النهائي للمرشد." },
                        ].map((card, i) => {
                          const CardIcon = card.icon;
                          return (
                            <Reveal key={card.title} delay={i * 90} className={i % 2 === 1 ? "sm:translate-y-6" : ""}>
                              <article className="editorial-card tilt-card h-full p-6">
                                <CardIcon className="h-9 w-9 text-teal-700 dark:text-teal-200" aria-hidden />
                                <h4 className="mt-4 font-display text-xl font-extrabold">{card.title}</h4>
                                <p className="mt-2 text-base leading-[1.8] text-[var(--text-secondary)]">{card.body}</p>
                              </article>
                            </Reveal>
                          );
                        })}
                      </div>
                    )}
                  </Reveal>
                </div>
              );
            })}
          </div>
        </section>

        {/* ===== How it works ===== */}

        <section id="how" className="scroll-mt-24 bg-[var(--surface-elevated)] py-16 lg:py-24">
          <div className="mx-auto w-full max-w-shell px-5 sm:px-8 lg:px-16">
            <Reveal className="mx-auto max-w-3xl text-center">
              <h2 className="font-display text-3xl font-extrabold sm:text-4xl">كيف يعمل سند؟</h2>
              <p className="mt-4 text-lg leading-[1.85] text-[var(--text-secondary)]">
                ثلاث خطوات فقط.
              </p>
            </Reveal>
            <ol className="relative mt-14 grid gap-12 md:grid-cols-3 md:gap-8">
              <span aria-hidden className="absolute right-[16%] left-[16%] top-9 hidden h-px bg-teal-600/35 md:block" />
              {STEPS.map((step, i) => {
                const Icon = step.icon;
                return (
                  <Reveal key={step.title} delay={i * 140}>
                    <li className="relative text-center md:px-4">
                      <span className="relative z-10 mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-[var(--surface-canvas)] bg-gradient-to-br from-navy-900 to-teal-600 text-white shadow-glow">
                        <Icon className="h-8 w-8" aria-hidden />
                      </span>
                      <p className="mt-5 text-sm font-extrabold text-teal-700 dark:text-teal-200">
                        الخطوة <span className="ltr-num">{i + 1}</span>
                      </p>
                      <h3 className="mt-1 font-display text-2xl font-extrabold">{step.title}</h3>
                      <p className="mx-auto mt-3 max-w-sm text-base leading-[1.85] text-[var(--text-secondary)]">
                        {step.body}
                      </p>
                    </li>
                  </Reveal>
                );
              })}
            </ol>
          </div>
        </section>

        {/* ===== Roles ===== */}
        <section id="roles" className="mx-auto w-full max-w-shell scroll-mt-24 px-5 py-16 sm:px-8 lg:px-16 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <Reveal className="lg:col-span-5">
              <GraduationCap className="h-12 w-12 text-teal-700 dark:text-teal-200" aria-hidden />
              <h2 className="mt-5 font-display text-3xl font-extrabold sm:text-4xl">صُمم لكل من يرافق الطالب</h2>
              <p className="mt-4 text-lg leading-[1.85] text-[var(--text-secondary)]">
                يدخل كل مستخدم بريده المسجل، فيحدد سند دوره تلقائيًا ويعرض له
                ما يخصه فقط — بلا كلمات مرور، وبرمز تحقق من 6 أرقام.
              </p>
              <a href={LOGIN_HASH} className="btn-primary mt-8 px-8">
                <LogIn className="h-5 w-5 -scale-x-100" aria-hidden />
                تسجيل الدخول
              </a>
            </Reveal>
            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
              {[
                { role: "الإدارة", body: "صورة شاملة عن المدرسة: مؤشرات، أولويات، تقارير، ومزامنة البيانات." },
                { role: "المرشد", body: "قائمة أولويات واضحة وخطط تحسين وسجل تدخلات لكل طالب محتاج." },
                { role: "المعلم", body: "فصله فقط: من تراجع، ومن خطته مستحقة، وما الخطوة التالية." },
                { role: "ولي الأمر", body: "ملف ابنه وتقدمه وخطة تحسينه وتقاريره — بخصوصية كاملة." },
              ].map((item, i) => (
                <Reveal key={item.role} delay={i * 90}>
                  <article className="editorial-card tilt-card h-full p-6">
                    <h3 className="font-display text-xl font-extrabold text-navy-900 dark:text-white">{item.role}</h3>
                    <p className="mt-2 text-base leading-[1.8] text-[var(--text-secondary)]">{item.body}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ===== Founders / project team ===== */}
        <section id="founders" className="scroll-mt-24 bg-[var(--surface-elevated)] py-16 lg:py-24">
          <div className="mx-auto w-full max-w-shell px-5 sm:px-8 lg:px-16">
            <Reveal className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-[var(--tint-gold-bg)] px-4 py-1.5 text-sm font-extrabold text-[var(--tint-gold-text)]">
                <GraduationCap className="h-4 w-4" aria-hidden />
                مشروع مادة الذكاء الاصطناعي
              </span>
              <h2 className="mt-4 font-display text-3xl font-extrabold sm:text-4xl">فريق المشروع</h2>
              <p className="mt-4 text-lg leading-[1.85] text-[var(--text-secondary)]">
                أعدّ هذا المشروع فريق من ثلاثة زملاء، كلٌّ منهم جاء بخبرته العملية.
              </p>
            </Reveal>
            <FoundersVideos
              founders={[
                { name: "ريهام مالك", role: "مساعد الرئيس التنفيذي لمدارس الرياض – الملقا، بخبرة 11 عامًا في التعليم", video: "/assets/founder-reham-welcome-v3.mp4", poster: "/assets/founder-reham-poster-v2.webp" },
                { name: "حمد الوهيب", role: "بكالوريوس إدارة عامة", video: "/assets/founder-hamad-welcome-v3.mp4", poster: "/assets/founder-hamad-poster-v2.webp" },
                { name: "محمد رضوان", role: "موظف بشركة مبيعات في الرياض، خريج كلية التجارة", video: "/assets/founder-mohamed-welcome-v3.mp4", poster: "/assets/founder-mohamed-poster-v2.webp" },
              ]}
            />
          </div>
        </section>

        {/* ===== Final CTA ===== */}
        <section className="mx-auto w-full max-w-shell px-5 py-16 sm:px-8 lg:px-16 lg:py-20">
          <Reveal>
            <div className="relative overflow-hidden rounded-[32px] bg-[#0a1e3d] px-6 py-14 text-center text-white sm:px-12 lg:py-20">
              <div aria-hidden className="pointer-events-none absolute inset-0">
                <div className="anim-aurora absolute -top-32 right-[12%] h-80 w-80 rounded-full bg-teal-600/25 blur-[100px]" />
                <div className="absolute -bottom-40 left-[8%] h-80 w-80 rounded-full bg-gold-400/15 blur-[100px]" />
                <OrbitArcs className="anim-orbit-rev absolute -left-24 -top-24 w-72 opacity-50" />
              </div>
              <LogoMark className="relative mx-auto h-16 w-16" />
              <h2 className="relative mx-auto mt-6 max-w-2xl font-display text-3xl font-extrabold leading-[1.35] sm:text-4xl">
                كل طالب يستحق من ينتبه له مبكرًا
              </h2>
              <p className="relative mx-auto mt-4 max-w-xl text-lg leading-[1.85] text-white/85">
                سجّل الدخول ببريدك المسجل في سند، وابدأ من قائمة الأولويات مباشرة.
              </p>
              <a href={LOGIN_HASH} className="btn-primary relative mt-9 px-10 text-lg">
                سجّل الدخول إلى سند
                <ArrowLeft className="h-5 w-5" aria-hidden />
              </a>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--surface-card)]">
        <div className="mx-auto flex w-full max-w-shell flex-col items-center gap-6 px-5 py-10 text-center sm:px-8 lg:flex-row lg:justify-between lg:px-16 lg:text-right">
          <div>
            <LogoLockup markClassName="h-10 w-10" nameClassName="text-xl" />
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {BRAND.name} — مشروع مادة الذكاء الاصطناعي. نظام إنذار مبكر لنجاح الطلاب.
            </p>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
            مؤشر الخطورة مساند للقرار التربوي، والقرار النهائي للمرشد.
            بيانات الطلاب محمية وفق نظام حماية البيانات الشخصية.
          </p>
          <a href={LOGIN_HASH} className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-btn border-2 border-teal-600 px-6 text-base font-extrabold text-teal-700 transition hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-600/10">
            <LogIn className="h-5 w-5 -scale-x-100" aria-hidden />
            تسجيل الدخول
          </a>
        </div>
      </footer>
    </div>
  );
}
