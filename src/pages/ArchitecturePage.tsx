import { useRef } from "react";
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  Cloud,
  Database,
  EyeOff,
  FileArchive,
  Fingerprint,
  FolderDown,
  Gauge,
  GitBranch,
  HandHeart,
  HardDriveDownload,
  History,
  KanbanSquare,
  KeyRound,
  Layers,
  Lock,
  Mail,
  MonitorSmartphone,
  Network,
  Printer,
  Rocket,
  School,
  ScrollText,
  Server,
  ShieldCheck,
  Sparkles,
  Table2,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Accordion,
  CheckRow,
  IconCard,
  SectionHead,
  Timeline,
  type Tone,
} from "../components/visual";

/**
 * «معمارية النظام» — architecture statement with a layered, animated
 * CSS-3D component diagram (no library): users/RBAC → Lovable frontend
 * (primary; Cloudflare Pages is a backup copy only) → Railway FastAPI →
 * Apps Script + Google Sheet (جهات_الاتصال) / Drive reports / email codes
 * from the admin (mj) account. Pointer parallax + flow animation are
 * disabled under prefers-reduced-motion and in print. No live data;
 * safe for any staff role.
 */

/* Scoped diagram styles: 3D depth, glow, animated data flow.
   Reduced-motion and print flatten everything to a static diagram. */
const DIAGRAM_CSS = `
.arch-scene { perspective: 1500px; }
.arch-stack {
  transform-style: preserve-3d;
  transform: rotateX(var(--arch-rx, 5deg)) rotateY(var(--arch-ry, 0deg));
  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}
.arch-layer {
  position: relative;
  transform: translateZ(var(--arch-z, 0px));
  transform-style: preserve-3d;
  border-radius: 20px;
}
.arch-layer::after {
  content: "";
  position: absolute; inset: 0;
  border-radius: inherit;
  transform: translateZ(-14px) translateY(10px);
  background: rgba(16, 43, 85, 0.16);
  filter: blur(2px);
  z-index: -1;
}
.arch-chip { transform: translateZ(30px); }
.arch-float { animation: arch-float 6s ease-in-out infinite; }
.arch-float-late { animation: arch-float 7s ease-in-out -3s infinite; }
@keyframes arch-float {
  0%, 100% { transform: translateZ(30px) translateY(0); }
  50% { transform: translateZ(30px) translateY(-5px); }
}
.arch-glow { animation: arch-glow 3.2s ease-in-out infinite; }
@keyframes arch-glow {
  0%, 100% { box-shadow: 0 18px 42px -14px rgba(24,166,160,.45), 0 0 0 1px rgba(24,166,160,.35), 0 0 26px -4px rgba(24,166,160,.35); }
  50% { box-shadow: 0 22px 48px -14px rgba(24,166,160,.6), 0 0 0 1px rgba(24,166,160,.55), 0 0 44px -2px rgba(24,166,160,.55); }
}
.arch-gold-glow { box-shadow: 0 20px 46px -16px rgba(16,43,85,.65), 0 0 34px -8px rgba(243,181,68,.5); }
.arch-connector {
  position: relative;
  height: 58px;
  transform: translateZ(10px);
}
.arch-connector::before {
  content: "";
  position: absolute; top: 0; bottom: 0; inset-inline-start: 50%;
  width: 3px; margin-inline-start: -1.5px;
  border-radius: 3px;
  background: repeating-linear-gradient(to bottom, #18a6a0 0 7px, rgba(24,166,160,.15) 7px 14px);
  background-size: 100% 28px;
  animation: arch-dash 1.1s linear infinite;
}
@keyframes arch-dash { to { background-position-y: 28px; } }
.arch-flow-dot {
  position: absolute; top: 0; inset-inline-start: 50%;
  width: 9px; height: 9px; margin-inline-start: -4.5px;
  border-radius: 999px;
  background: #f3b544;
  box-shadow: 0 0 10px 2px rgba(243,181,68,.75);
  animation: arch-flow 2.1s linear infinite;
}
@keyframes arch-flow {
  0% { transform: translateY(-3px); opacity: 0; }
  18% { opacity: 1; }
  82% { opacity: 1; }
  100% { transform: translateY(50px); opacity: 0; }
}
.arch-aurora {
  position: absolute; border-radius: 999px; filter: blur(46px);
  pointer-events: none; animation: arch-aurora 13s ease-in-out infinite;
}
@keyframes arch-aurora {
  0%, 100% { transform: translate3d(0,0,0) scale(1); opacity: .55; }
  50% { transform: translate3d(-26px,16px,0) scale(1.14); opacity: .85; }
}
@media (prefers-reduced-motion: reduce) {
  .arch-stack, .arch-layer, .arch-chip, .arch-connector { transform: none !important; }
  .arch-float, .arch-float-late, .arch-glow, .arch-aurora,
  .arch-connector::before, .arch-flow-dot { animation: none !important; }
  .arch-flow-dot { opacity: 1; transform: translateY(24px); }
}
@media print {
  .arch-stack, .arch-layer, .arch-chip, .arch-connector { transform: none !important; }
  .arch-float, .arch-float-late, .arch-glow, .arch-aurora,
  .arch-connector::before, .arch-flow-dot { animation: none !important; box-shadow: none !important; }
  .arch-aurora, .arch-flow-dot, .arch-layer::after { display: none !important; }
}
`;

function Chip({
  icon: Icon,
  label,
  sub,
  tone = "light",
  float = false,
}: {
  icon?: typeof Network;
  label: string;
  sub?: string;
  tone?: "light" | "navy" | "gold" | "dashed";
  float?: boolean;
}) {
  const tones: Record<string, string> = {
    light:
      "border-teal-600/25 bg-white/90 text-navy-900 shadow-[0_10px_24px_-12px_rgba(16,43,85,.45)] dark:border-teal-400/30 dark:bg-slate-800/90 dark:text-white",
    navy: "border-white/15 bg-white/10 text-white shadow-[0_10px_24px_-12px_rgba(0,0,0,.6)]",
    gold: "border-gold-400/60 bg-gold-400/15 text-navy-900 dark:text-gold-400",
    dashed:
      "border-dashed border-slate-400/70 bg-transparent text-[#64748b] dark:border-slate-500 dark:text-slate-300",
  };
  return (
    <span
      className={`arch-chip ${float ? "arch-float" : ""} inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-extrabold ${tones[tone]}`}
    >
      {Icon ? <Icon className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" aria-hidden /> : null}
      {label}
      {sub ? <span className="text-[11px] font-bold opacity-70">{sub}</span> : null}
    </span>
  );
}

function Layer({
  z,
  className,
  badge,
  icon: Icon,
  title,
  subtitle,
  dark = false,
  children,
}: {
  z: number;
  className: string;
  badge: string;
  icon: typeof Network;
  title: string;
  subtitle: string;
  dark?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`arch-layer border p-4 sm:p-5 ${className}`}
      style={{ "--arch-z": `${z}px` } as React.CSSProperties}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-btn ${
            dark ? "bg-gold-400 text-navy-900" : "bg-navy-900 text-gold-400"
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className={`font-display text-base font-extrabold sm:text-lg ${dark ? "text-white" : "text-navy-900 dark:text-white"}`}>
            {title}
          </p>
          <p className={`text-[13px] font-semibold leading-snug ${dark ? "text-navy-100" : "text-[#64748b] dark:text-slate-300"}`}>
            {subtitle}
          </p>
        </div>
        <span
          className={`ms-auto shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
            dark ? "bg-white/10 text-gold-400" : "bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300"
          }`}
        >
          {badge}
        </span>
      </div>
      <div className="mt-3.5 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Connector({ label }: { label: string }) {
  return (
    <div className="arch-connector" aria-hidden>
      <span className="arch-flow-dot" />
      <span className="arch-flow-dot" style={{ animationDelay: "0.7s" }} />
      <span className="arch-flow-dot" style={{ animationDelay: "1.4s" }} />
      <span className="absolute inset-inline-start-1/2 top-1/2 -translate-y-1/2 translate-x-3 whitespace-nowrap rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-extrabold text-teal-700 shadow-sm ring-1 ring-teal-600/20 dark:bg-slate-800 dark:text-teal-300">
        {label}
      </span>
    </div>
  );
}

function ArchitectureDiagram() {
  const stackRef = useRef<HTMLDivElement>(null);

  // Pointer parallax: gentle tilt toward the cursor; skipped entirely
  // for reduced-motion users (CSS also flattens the scene for them).
  const onMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const el = stackRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty("--arch-rx", `${5 - py * 7}deg`);
    el.style.setProperty("--arch-ry", `${px * -7}deg`);
  };
  const onLeave = () => {
    const el = stackRef.current;
    if (!el) return;
    el.style.setProperty("--arch-rx", "5deg");
    el.style.setProperty("--arch-ry", "0deg");
  };

  return (
    <figure>
      <style>{DIAGRAM_CSS}</style>
      <div
        className="arch-scene relative overflow-hidden rounded-[24px] bg-gradient-to-b from-[#eef4fb] via-white to-[#e6f7f6] px-3 py-6 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950 sm:px-8"
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        role="img"
        aria-label="مخطط معمارية سند بطبقات: المستخدمون بأدوارهم، ثم واجهة Lovable الأساسية ونسخة Cloudflare الاحتياطية، ثم خادم FastAPI على Railway، ثم Apps Script وجدول البيانات بورقة جهات الاتصال وتقارير Drive وبريد رموز الدخول من حساب الإدارة"
      >
        <div className="arch-aurora -top-10 start-6 h-44 w-44 bg-teal-400/40" aria-hidden />
        <div className="arch-aurora bottom-0 end-4 h-40 w-40 bg-gold-400/40" style={{ animationDelay: "-6s" }} aria-hidden />
        <div className="arch-stack relative mx-auto max-w-2xl" ref={stackRef}>
          <Layer
            z={70}
            badge="صلاحيات حسب الدور RBAC"
            icon={Users}
            title="المستخدمون"
            subtitle="كل دور يرى نطاقه فقط — مفروض على الخادم لا في الواجهة وحدها"
            className="border-slate-300/80 bg-white/85 shadow-[0_18px_40px_-18px_rgba(16,43,85,.5)] backdrop-blur dark:border-slate-600 dark:bg-slate-800/85"
          >
            <Chip label="إدارة" sub="الكل" float />
            <Chip label="مرشد" sub="الكل" />
            <Chip label="معلم" sub="فصل واحد" />
            <Chip label="ولي أمر" sub="ابنه فقط" />
          </Layer>

          <Connector label="HTTPS" />

          <Layer
            z={95}
            badge="الواجهة الأساسية"
            icon={MonitorSmartphone}
            title="الواجهة — Lovable"
            subtitle="React عربي RTL ‏(PWA) — النشر الأساسي"
            className="arch-glow border-teal-500/60 bg-gradient-to-bl from-white to-teal-50 dark:from-slate-800 dark:to-teal-950"
          >
            <Chip icon={ShieldCheck} label="إدارة المستخدمين والصلاحيات" float />
            <Chip icon={CalendarDays} label="تقويم المتابعات" />
            <Chip icon={KanbanSquare} label="لوحة كانبان — التدخلات" />
            <Chip icon={BadgeCheck} label="إدخال الدرجات بتحقق مزدوج" />
            <Chip icon={History} label="سجل التدقيق" />
            <Chip icon={Cloud} label="Cloudflare Pages" sub="نسخة احتياطية فقط" tone="dashed" />
          </Layer>

          <Connector label="API + رمز جلسة موقعة" />

          <Layer
            z={55}
            badge="قلب النظام"
            icon={Server}
            title="الخادم — Railway · FastAPI"
            subtitle="كل طلب يمر هنا: الواجهة لا تصل إلى البيانات أو المفاتيح مباشرة"
            dark
            className="arch-gold-glow border-navy-900 bg-gradient-to-bl from-[#163a6e] to-navy-900"
          >
            <Chip label="مصادقة برمز بريد" tone="navy" float />
            <Chip label="فرض الأدوار RBAC" tone="navy" />
            <Chip label="نماذج خطورة" sub="أفقان" tone="navy" />
            <Chip label="تقارير وتصدير" tone="navy" />
            <Chip label="سجل تدقيق" tone="navy" />
          </Layer>

          <Connector label="قراءة / كتابة · حفظ PDF · بريد" />

          <div className="grid gap-3 sm:grid-cols-2" style={{ transformStyle: "preserve-3d" }}>
            <Layer
              z={30}
              badge="مصدر البيانات"
              icon={Database}
              title="Apps Script + Google Sheet"
              subtitle="بيانات الطلاب والنتائج، وورقة «جهات_الاتصال» مصدر الأدوار وربط ولي الأمر"
              className="border-[#2867C7]/40 bg-[#eef4fb]/95 shadow-[0_16px_36px_-16px_rgba(40,103,199,.55)] dark:bg-slate-800/95"
            >
              <Chip label="جهات_الاتصال" sub="الأدوار والصلاحيات" tone="gold" float />
              <Chip label="مزامنة مع الخادم" />
            </Layer>
            <Layer
              z={30}
              badge="التقارير والبريد"
              icon={FolderDown}
              title="Google Drive + البريد"
              subtitle="تقارير PDF في Drive تُشارك بالاسم، لا برابط عام"
              className="border-[#2867C7]/40 bg-[#eef4fb]/95 shadow-[0_16px_36px_-16px_rgba(40,103,199,.55)] dark:bg-slate-800/95"
            >
              <Chip icon={Mail} label="رموز الدخول من حساب الإدارة" float />
              <span className="arch-chip inline-flex items-center rounded-full border border-gold-400/60 bg-gold-400/15 px-3 py-1.5 text-[12px] font-extrabold text-navy-900 dark:text-gold-400" dir="ltr">
                mjgegvdj@gmail.com
              </span>
            </Layer>
          </div>

          <div className="mt-3 flex justify-center" style={{ transformStyle: "preserve-3d" }}>
            <span className="arch-chip arch-float-late inline-flex items-center gap-1.5 rounded-full border border-[#7860D8]/40 bg-[#f1eefc]/95 px-3.5 py-1.5 text-[13px] font-extrabold text-[#654cc4] shadow-[0_12px_28px_-12px_rgba(120,96,216,.6)] dark:bg-slate-800 dark:text-[#c4b5f5]">
              <Sparkles className="h-4 w-4" aria-hidden />
              Gemini — نصوص التقارير من إحصاءات مجهولة فقط، بلا أسماء أو صور
            </span>
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-center text-[13px] font-semibold leading-relaxed text-[#64748b]">
        Lovable أساسية وCloudflare احتياطية فقط؛ كل طلب عبر Railway، وGemini بلا أسماء أو صور.
      </figcaption>
    </figure>
  );
}

const SECURITY_LAYERS: { icon: typeof KeyRound; tone: Tone; title: string; body: string }[] = [
  {
    icon: Fingerprint, tone: "teal",
    title: "المصادقة برمز لمرة واحدة",
    body: "رمز لمرة واحدة من حساب الإدارة mjgegvdj@gmail.com إلى بريد مسجل في «جهات_الاتصال»، ثم جلسة موقعة قصيرة؛ لا كلمات مرور.",
  },
  {
    icon: UserCheck, tone: "navy",
    title: "صلاحيات حسب الدور على الخادم (RBAC)",
    body: "أدوار مفروضة على الخادم وتُدار من «إدارة المستخدمين والصلاحيات» (إدارة فقط): إدارة ومرشد = الكل، معلم = فصل واحد، ولي أمر = ابنه فقط؛ التصدير والنشر للإدارة فقط.",
  },
  {
    icon: BadgeCheck, tone: "mint",
    title: "تحقق مزدوج من الدرجات قبل الحفظ",
    body: "الدرجة تُتحقق منها مزدوجًا قبل الحفظ، فلا تصل قيمة خاطئة إلى النماذج أو التقارير.",
  },
  {
    icon: EyeOff, tone: "violet",
    title: "معرّفات مجهولة مفتاحًا للطالب",
    body: "STU-XXXX مفتاح الربط في النماذج والتقارير والتصدير؛ الاسم والصورة للعرض داخل النظام فقط، والتصدير البحثي مجهول افتراضيًا.",
  },
  {
    icon: Sparkles, tone: "violet",
    title: "عزل الذكاء الاصطناعي التوليدي",
    body: "Gemini يستقبل إحصاءات ومعرّفات مجهولة فقط — لا أسماء ولا صور — وعند تعذره يعمل قالب محلي.",
  },
  {
    icon: Lock, tone: "gold",
    title: "مفاتيح وأسرار على الخادم فقط",
    body: "المفاتيح ورمز المزامنة متغيرات بيئة على Railway فقط؛ لا تظهر في الواجهة أو التقارير أو سجل التدقيق.",
  },
  {
    icon: ScrollText, tone: "navy",
    title: "سجل تدقيق وتحقق عام آمن",
    body: "التصدير والدورة الشهرية وتغييرات الصلاحيات في سجل التدقيق؛ تحقق QR يؤكد أصالة التقرير ورقمه فقط، بلا بيانات طالب.",
  },
  {
    icon: HandHeart, tone: "rose",
    title: "الإنسان في الحلقة",
    body: "مؤشر الخطورة مساند فقط؛ الاعتماد النهائي للمرشد والأخصائي، وفق نظام حماية البيانات الشخصية.",
  },
];

const FREE_TIER_ROWS: { icon: typeof Cloud; tone: Tone; service: string; role: string; limit: string }[] = [
  { icon: MonitorSmartphone, tone: "teal", service: "Lovable", role: "الواجهة الأساسية",
    limit: "حدود النشر والرصيد حسب خطة الحساب؛ الكود في Git." },
  { icon: Cloud, tone: "amber", service: "Cloudflare Pages", role: "نسخة احتياطية فقط",
    limit: "نحو 500 عملية نشر شهريًا في الباقة المجانية." },
  { icon: Server, tone: "navy", service: "Railway (Free/Trial)", role: "خادم FastAPI والنماذج",
    limit: "رصيد وموارد محدودة؛ قد يُقيَّد عند نفاد الرصيد، والدورة الكبيرة دفعات." },
  { icon: Mail, tone: "gold", service: "Google Apps Script + MailApp", role: "مزامنة الجداول وبريد الرموز والتقارير",
    limit: "MailApp نحو 100 رسالة/يوم (Gmail) و1,500 (Workspace)." },
  { icon: Table2, tone: "mint", service: "Google Sheets / Drive", role: "البيانات وملفات PDF",
    limit: "مناسبة لمدرسة واحدة بمئات الطلاب، لا لعشرات الآلاف." },
  { icon: Sparkles, tone: "violet", service: "Gemini (الباقة المجانية)", role: "نصوص التقارير",
    limit: "حدود معدل بالدقيقة/اليوم؛ عند بلوغها يعمل القالب المحلي." },
];

const ROADMAP: { icon: typeof School; tone: Tone; phase: string; body: string }[] = [
  { icon: School, tone: "teal", phase: "المرحلة الحالية — مدرسة واحدة",
    body: "Lovable أساسية وCloudflare احتياطية، جداول بيانات، خادم واحد، دورة شهرية دفعات — لمئات الطلاب." },
  { icon: TrendingUp, tone: "navy", phase: "نمو داخل المدرسة",
    body: "Railway مدفوع صغير، Workspace لرفع حصة البريد، جدولة خارج الذروة." },
  { icon: Building2, tone: "gold", phase: "عدة مدارس",
    body: "PostgreSQL بدل الجداول، عزل كل مدرسة، طابور تقارير، مراقبة مركزية." },
  { icon: Gauge, tone: "violet", phase: "نضج النموذج",
    body: "إعادة تدريب دورية، مراقبة انحراف، اختبار A/B للعتبات قبل الإنتاج." },
];

const BACKUP_ROWS: { icon: typeof Database; tone: Tone; title: string; text: string }[] = [
  { icon: HardDriveDownload, tone: "teal", title: "البيانات",
    text: "سجل إصدارات Google، وتصدير دوري (xlsx/csv) إلى Drive منفصل." },
  { icon: Users, tone: "navy", title: "جهات الاتصال والصلاحيات",
    text: "ورقة «جهات_الاتصال» مصدر الأدوار والربط؛ الاستعادة تبدأ منها." },
  { icon: GitBranch, tone: "gold", title: "الكود والنماذج",
    text: "في Git (Lovable أساسية وCloudflare احتياطية)؛ إعادة النشر تستعيد النظام." },
  { icon: KeyRound, tone: "rose", title: "الأسرار",
    text: "أسماؤها في وثائق التشغيل وقيمها في مدير كلمات مرور الإدارة فقط." },
  { icon: History, tone: "violet", title: "تمرين استعادة",
    text: "كل فصل دراسي في بيئة تجريبية قبل اعتماد النسخة." },
];

export function ArchitecturePage() {
  return (
    <div className="space-y-5">
      <section className="editorial-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <Network className="h-6 w-6 text-teal-600" aria-hidden /> معمارية النظام
          </h2>
          <button type="button" onClick={() => window.print()}
            className="no-print ms-auto inline-flex items-center gap-1.5 rounded-btn border border-[var(--border-hairline)] px-4 py-2 text-xs font-extrabold hover:border-teal-600 hover:text-teal-700">
            <Printer className="h-4 w-4" aria-hidden /> طباعة بيان المعمارية
          </button>
        </div>
        <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">
          واجهة Lovable الأساسية (Cloudflare احتياطية فقط)، خادم FastAPI على Railway، وبيانات
          Google Sheet عبر Apps Script · 4 أدوار · أفقا خطورة · {SECURITY_LAYERS.length} طبقات أمان
        </p>
      </section>

      <section className="editorial-card print-card p-5 sm:p-6">
        <SectionHead icon={<Layers />} title="مخطط المكونات" sub="Lovable أساسية — Cloudflare احتياطية فقط" tone="teal" />
        <ArchitectureDiagram />
      </section>

      <section className="space-y-3 [&_.grid]:print:grid-rows-[1fr]" aria-label="تفاصيل المعمارية">
      <Accordion icon={<ShieldCheck />} tone="mint" title="طبقات الأمان والخصوصية">
        <div className="grid gap-3 lg:grid-cols-2">
          {SECURITY_LAYERS.map((layer) => (
            <Accordion key={layer.title} icon={<layer.icon />} title={layer.title} tone={layer.tone}>
              <p>{layer.body}</p>
            </Accordion>
          ))}
        </div>
      </Accordion>

      <Accordion icon={<Gauge />} tone="amber" title="حدود الباقات المجانية (تقريبية — تحقق قبل التوسع)">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FREE_TIER_ROWS.map((row, i) => (
            <IconCard key={row.service} icon={<row.icon />} title={row.service}
              text={`${row.role} — ${row.limit}`} tone={row.tone} delay={i * 70} />
          ))}
        </div>
      </Accordion>

      <Accordion icon={<Rocket />} tone="navy" title="خارطة التوسع — من مدرسة واحدة إلى عدة مدارس">
          <Timeline steps={ROADMAP.map((r) => ({ icon: <r.icon />, title: r.phase, text: r.body, tone: r.tone }))} />
      </Accordion>

      <Accordion icon={<FileArchive />} tone="gold" title="النسخ الاحتياطي والاستعادة">
          <ul className="space-y-2.5">
            {BACKUP_ROWS.map((row) => (
              <CheckRow key={row.title} icon={<row.icon />} title={row.title} text={row.text} tone={row.tone} />
            ))}
          </ul>
      </Accordion>
      </section>
    </div>
  );
}
