import {
  Cloud,
  Database,
  FileArchive,
  Gauge,
  HardDriveDownload,
  KeyRound,
  Network,
  Printer,
  Rocket,
  Server,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { BRAND } from "../lib/brand";

/**
 * «معمارية النظام» — static, print-friendly architecture statement:
 * component diagram (SVG boxes + arrows), security layers, free-tier
 * limits (approximate — verify with each provider), scaling roadmap,
 * and backup/restore notes. No live data; safe for any staff role.
 */

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Network;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="editorial-card print-card p-5 sm:p-6">
      <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-extrabold text-navy-900">
        <span className="flex h-9 w-9 items-center justify-center rounded-btn bg-teal-50 text-teal-700">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        {title}
        <span className="h-1.5 w-8 rounded-full bg-gold-400" aria-hidden />
      </h3>
      <div className="space-y-2.5 text-sm leading-relaxed text-[#475569]">{children}</div>
    </section>
  );
}

interface DiagramBox {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  lines: string[];
  fill: string;
  stroke: string;
  titleColor: string;
}

const BOXES: DiagramBox[] = [
  { x: 590, y: 30, w: 190, h: 84, title: "المستخدمون", lines: ["إدارة · معلم · مرشد", "ولي أمر (ابنه فقط)"], fill: "#F7F9FC", stroke: "#cbd5e1", titleColor: "#102B55" },
  { x: 350, y: 30, w: 190, h: 84, title: "الواجهة — Cloudflare Pages", lines: ["React عربي RTL + PWA", "ملفات ثابتة على CDN"], fill: "#e6f7f6", stroke: "#18A6A0", titleColor: "#12857f" },
  { x: 110, y: 30, w: 190, h: 84, title: "الخادم — Railway FastAPI", lines: ["مصادقة · نماذج خطورة", "تقارير · تدقيق · تصدير"], fill: "#102B55", stroke: "#102B55", titleColor: "#F3B544" },
  { x: 590, y: 190, w: 190, h: 84, title: "المصادقة", lines: ["رمز بريد لمرة واحدة", "جلسة موقعة + أدوار"], fill: "#fff7e6", stroke: "#F3B544", titleColor: "#92600a" },
  { x: 350, y: 190, w: 190, h: 84, title: "Google Sheets + Apps Script", lines: ["بيانات الطلاب والنتائج", "مزامنة وبريد التقارير"], fill: "#eef4fb", stroke: "#2867C7", titleColor: "#1d4473" },
  { x: 110, y: 190, w: 190, h: 84, title: "Google Drive", lines: ["تقارير PDF الشهرية", "مشاركة بالاسم لا برابط عام"], fill: "#eef4fb", stroke: "#2867C7", titleColor: "#1d4473" },
  { x: 230, y: 340, w: 190, h: 84, title: "Gemini", lines: ["نصوص التقارير فقط", "إحصاءات مجهولة — بلا أسماء"], fill: "#f1eefc", stroke: "#7860D8", titleColor: "#654cc4" },
];

const ARROWS: { x1: number; y1: number; x2: number; y2: number; label: string; lx: number; ly: number }[] = [
  { x1: 590, y1: 72, x2: 545, y2: 72, label: "HTTPS", lx: 567, ly: 62 },
  { x1: 350, y1: 72, x2: 305, y2: 72, label: "API + رمز الجلسة", lx: 327, ly: 62 },
  { x1: 205, y1: 114, x2: 205, y2: 185, label: "حفظ PDF", lx: 205, ly: 152 },
  { x1: 300, y1: 114, x2: 400, y2: 185, label: "قراءة/كتابة", lx: 352, ly: 142 },
  { x1: 160, y1: 114, x2: 640, y2: 185, label: "تحقق من الدور", lx: 430, ly: 128 },
  { x1: 255, y1: 274, x2: 290, y2: 335, label: "ملخص مجهول", lx: 238, ly: 308 },
];

function ArchitectureDiagram() {
  return (
    <figure>
      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 810 450"
          className="mx-auto w-full min-w-[640px] max-w-3xl"
          role="img"
          aria-label="مخطط معمارية سند: المستخدمون يصلون عبر واجهة Cloudflare Pages إلى خادم FastAPI على Railway، المتصل بجداول بيانات جوجل وDrive وGemini والمصادقة"
        >
          <defs>
            <marker id="arch-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
            </marker>
          </defs>
          {ARROWS.map((a) => (
            <g key={a.label}>
              <line
                x1={a.x1}
                y1={a.y1}
                x2={a.x2}
                y2={a.y2}
                stroke="#94a3b8"
                strokeWidth="1.8"
                markerEnd="url(#arch-arrow)"
              />
              <text x={a.lx} y={a.ly} textAnchor="middle" fontSize="11" fontWeight="700" fill="#64748b">
                {a.label}
              </text>
            </g>
          ))}
          {BOXES.map((box) => (
            <g key={box.title}>
              <rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                rx="14"
                fill={box.fill}
                stroke={box.stroke}
                strokeWidth="1.8"
              />
              <text
                x={box.x + box.w / 2}
                y={box.y + 28}
                textAnchor="middle"
                fontSize="14"
                fontWeight="800"
                fill={box.titleColor}
              >
                {box.title}
              </text>
              {box.lines.map((line, i) => (
                <text
                  key={line}
                  x={box.x + box.w / 2}
                  y={box.y + 50 + i * 18}
                  textAnchor="middle"
                  fontSize="11.5"
                  fill={box.fill === "#102B55" ? "#dce8f7" : "#475569"}
                >
                  {line}
                </text>
              ))}
            </g>
          ))}
        </svg>
      </div>
      <figcaption className="mt-2 text-center text-[11px] font-semibold leading-relaxed text-[#64748b]">
        كل طلب يمر بالخادم: الواجهة لا تصل إلى البيانات أو المفاتيح مباشرة،
        وGemini لا يستقبل أسماء أو صور طلاب أبدًا.
      </figcaption>
    </figure>
  );
}

const SECURITY_LAYERS: { title: string; body: string }[] = [
  {
    title: "المصادقة برمز لمرة واحدة",
    body: "الدخول برمز يُرسل إلى البريد المسجل لدى المدرسة، ثم جلسة موقعة قصيرة العمر. لا كلمات مرور مخزنة، ولا دخول لغير المسجلين في جهات الاتصال.",
  },
  {
    title: "صلاحيات حسب الدور على الخادم",
    body: "الإدارة والمعلم والمرشد وولي الأمر أدوار مفروضة في الخادم لا في الواجهة فقط: ولي الأمر يرى ابنه وحده، والمعلم فصله، والتصدير البحثي والنشر للإدارة فقط.",
  },
  {
    title: "معرّفات مجهولة مفتاحًا للطالب",
    body: "المعرّف STU-XXXX هو مفتاح الربط في النماذج والتقارير والتصدير؛ الاسم والفصل والصورة للعرض داخل النظام فقط، والتصدير البحثي مجهول الهوية افتراضيًا.",
  },
  {
    title: "عزل الذكاء الاصطناعي التوليدي",
    body: "إلى Gemini تذهب إحصاءات ومعرّفات مجهولة فقط لتوليد نصوص التقارير — لا أسماء ولا صور ولا بيانات تعريف. وعند تعذره يعمل قالب احتياطي محلي.",
  },
  {
    title: "مفاتيح وأسرار على الخادم فقط",
    body: "مفاتيح Gemini وربط جداول البيانات ورمز المزامنة متغيرات بيئة على Railway، لا تظهر في الواجهة ولا في التقارير ولا في سجل التدقيق.",
  },
  {
    title: "سجل تدقيق وتحقق عام آمن",
    body: "الإجراءات الحساسة (تصدير، دورة شهرية، تغييرات) تُسجَّل في سجل التدقيق. والتحقق من التقرير برمز QR يؤكد الأصالة ورقم التقرير فقط، دون أي بيانات طالب.",
  },
  {
    title: "الإنسان في الحلقة",
    body: "مؤشر الخطورة مساند للقرار التربوي لا بديل عنه؛ الاعتماد النهائي للمرشد والأخصائي، وفق نظام حماية البيانات الشخصية.",
  },
];

const FREE_TIER_ROWS: { service: string; role: string; limit: string }[] = [
  {
    service: "Cloudflare Pages",
    role: "استضافة الواجهة (ملفات ثابتة + CDN)",
    limit: "الباقة المجانية سخية للمواقع الثابتة: طلبات وعرض نطاق واسعان، وحدّ عملي على عدد عمليات النشر شهريًا (نحو 500).",
  },
  {
    service: "Railway (Free/Trial)",
    role: "تشغيل خادم FastAPI والنماذج",
    limit: "رصيد وموارد محدودة (ذاكرة/معالج/شبكة)؛ قد يتوقف أو يُقيَّد عند نفاد الرصيد، والدورة الشهرية الكبيرة تُقسَّم دفعات.",
  },
  {
    service: "Google Apps Script + MailApp",
    role: "المزامنة مع الجداول وإرسال بريد التقارير",
    limit: "حصص يومية للتنفيذ والبريد: MailApp نحو 100 رسالة/يوم لحساب Gmail عادي ونحو 1,500 لحساب Workspace — حدّ فعلي لحجم الدفعة الشهرية.",
  },
  {
    service: "Google Sheets / Drive",
    role: "قاعدة البيانات العملية وملفات PDF",
    limit: "حدود خلايا وطلبات API ومساحة تخزين الحساب؛ مناسبة لمدرسة واحدة ودفعات بمئات الطلاب، لا لعشرات الآلاف.",
  },
  {
    service: "Gemini (الباقة المجانية)",
    role: "نصوص التقارير والملخصات",
    limit: "حدود معدل طلبات بالدقيقة/اليوم تختلف حسب النموذج وتتغير؛ عند بلوغها يعمل القالب الاحتياطي دون توقف النظام.",
  },
];

const ROADMAP: { phase: string; body: string }[] = [
  {
    phase: "المرحلة الحالية — مدرسة واحدة",
    body: "جداول بيانات مصدرًا للبيانات، خادم واحد، دورة شهرية مقسمة دفعات. كافية لدفعة بمئات الطلاب مع مراقبة الحصص.",
  },
  {
    phase: "نمو داخل المدرسة",
    body: "ترقية Railway لباقة مدفوعة صغيرة (ذاكرة ونسخ متعددة)، حساب Workspace لرفع حصة البريد، وجدولة الدورة الشهرية خارج أوقات الذروة.",
  },
  {
    phase: "عدة مدارس",
    body: "قاعدة بيانات حقيقية (PostgreSQL) بدل الجداول، عزل بيانات كل مدرسة (multi-tenancy)، طابور مهام للتقارير، ومراقبة أخطاء وأداء مركزية.",
  },
  {
    phase: "نضج النموذج",
    body: "إعادة تدريب دورية على بيانات محلية موثقة، مراقبة انحراف مستمرة، واختبارات A/B للعتبات قبل أي تغيير إنتاجي.",
  },
];

export function ArchitecturePage() {
  return (
    <div className="space-y-5">
      <section className="editorial-card overflow-hidden">
        <div className="bg-navy-900 px-5 py-5 text-white sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <Network className="h-6 w-6 text-gold-400" aria-hidden /> معمارية النظام
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-navy-100">
            كيف بُني {BRAND.name} ({BRAND.tagline}): المكونات واتصالاتها، طبقات
            الأمان، حدود الباقات المجانية بصراحة، وخارطة التوسع والنسخ الاحتياطي.
            صُممت الصفحة لتُطبع وتُرفق بأي عرض أو تقرير رسمي.
          </p>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print mt-3 inline-flex items-center gap-1.5 rounded-btn bg-gold-400 px-4 py-2 text-xs font-extrabold text-navy-900 hover:brightness-105"
          >
            <Printer className="h-4 w-4" aria-hidden /> طباعة بيان المعمارية
          </button>
        </div>
      </section>

      <Section icon={Network} title="مخطط المكونات">
        <ArchitectureDiagram />
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <li className="flex gap-2">
            <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">الواجهة:</strong> تطبيق React عربي
              RTL يعمل كتطبيق قابل للتثبيت (PWA)، يُنشر ملفات ثابتة على Cloudflare
              Pages ويُقدَّم من أقرب نقطة CDN.
            </span>
          </li>
          <li className="flex gap-2">
            <Server className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">الخادم:</strong> FastAPI على Railway
              يحمل نماذج الخطورة (أفقان: مبكر ومتأخر)، ويفرض المصادقة والأدوار،
              ويولّد التقارير والتصديرات.
            </span>
          </li>
          <li className="flex gap-2">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">البيانات:</strong> Google Sheets
              عبر Apps Script مصدرًا عمليًا يحرره فريق المدرسة، وDrive لحفظ تقارير
              PDF ومشاركتها بالاسم.
            </span>
          </li>
          <li className="flex gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">التوليد:</strong> Gemini يكتب نصوص
              التقارير من إحصاءات مجهولة فقط، مع قالب احتياطي محلي عند تعذره أو
              بلوغ حصته.
            </span>
          </li>
        </ul>
      </Section>

      <Section icon={ShieldCheck} title="طبقات الأمان والخصوصية">
        <ul className="space-y-3">
          {SECURITY_LAYERS.map((layer) => (
            <li key={layer.title} className="flex gap-2.5">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
              <span>
                <strong className="text-navy-900">{layer.title}:</strong> {layer.body}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section icon={Gauge} title="حدود الباقات المجانية (تقريبية)">
        <p>
          النظام يعمل اليوم بلا تكلفة استضافة تقريبًا، لكن لكل خدمة سقفًا. الأرقام
          التالية <strong className="text-navy-900">تقريبية وتتغير بقرار المزود</strong> —
          تحقق من صفحة حدود كل مزود قبل أي التزام أو توسع.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="text-right text-[11px] font-bold text-[#64748b]">
                <th className="pb-2 font-bold">الخدمة</th>
                <th className="pb-2 font-bold">دورها في سند</th>
                <th className="pb-2 font-bold">الحد العملي التقريبي</th>
              </tr>
            </thead>
            <tbody>
              {FREE_TIER_ROWS.map((row) => (
                <tr key={row.service} className="border-t border-[#e5eaf1] align-top">
                  <td className="py-2.5 font-extrabold text-navy-900">{row.service}</td>
                  <td className="py-2.5">{row.role}</td>
                  <td className="py-2.5">{row.limit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section icon={Rocket} title="خارطة التوسع">
        <ol className="space-y-3">
          {ROADMAP.map((item, i) => (
            <li key={item.phase} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-extrabold text-gold-400 ltr-num">
                {i + 1}
              </span>
              <span>
                <strong className="text-navy-900">{item.phase}:</strong> {item.body}
              </span>
            </li>
          ))}
        </ol>
      </Section>

      <Section icon={FileArchive} title="النسخ الاحتياطي والاستعادة">
        <ul className="space-y-2.5">
          <li className="flex gap-2.5">
            <HardDriveDownload className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">البيانات:</strong> جدول البيانات
              يحتفظ بسجل إصدارات Google، ويُصدَّر دوريًا (نسخة xlsx/csv) إلى Drive
              منفصل؛ التصدير البحثي المجهول من الإعدادات نسخة تحليلية إضافية.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">جهات الاتصال والصلاحيات:</strong>{" "}
              ورقة جهات الاتصال هي مصدر الأدوار والربط بولي الأمر؛ أي استعادة تبدأ
              منها ثم مزامنة الصلاحيات من النظام.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Server className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">الكود والنماذج:</strong> الواجهة
              والخادم وملفات النماذج في مستودعات Git؛ إعادة النشر من المستودع
              تستعيد النظام كاملًا على أي حساب استضافة جديد.
            </span>
          </li>
          <li className="flex gap-2.5">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
            <span>
              <strong className="text-navy-900">الأسرار:</strong> قائمة متغيرات
              البيئة (مفاتيح Gemini، رمز المزامنة، إعدادات البريد) موثقة بأسمائها
              فقط في وثائق التشغيل، وقيمها في مدير كلمات مرور الإدارة — لا في الكود
              ولا في النسخ الاحتياطية.
            </span>
          </li>
          <li>
            <strong className="text-navy-900">تمرين استعادة:</strong> مرة كل فصل
            دراسي، تُستعاد نسخة الجدول في بيئة تجريبية ويُتحقق من تسجيل الدخول
            ودورة شهرية صغيرة قبل اعتماد النسخة.
          </li>
        </ul>
      </Section>
    </div>
  );
}
