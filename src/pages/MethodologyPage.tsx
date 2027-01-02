import {
  Ban,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FlaskConical,
  Gauge,
  Globe,
  GraduationCap,
  HandHeart,
  HeartPulse,
  Home,
  Layers,
  Lock,
  MessageSquare,
  Printer,
  Puzzle,
  RefreshCcw,
  Scale,
  School,
  ShieldCheck,
  Shuffle,
  Sigma,
  Target,
  TreePine,
  TrendingUp,
  TriangleAlert,
  User,
  UserCheck,
  Waves,
  Wifi,
  Zap,
} from "lucide-react";
import { FEATURE_DEFS } from "../lib/features";
import {
  Accordion,
  CheckRow,
  IconCard,
  SectionHead,
  StatTile,
  Timeline,
  type Tone,
} from "../components/visual";

/**
 * «المنهجية والحدود» — visual methodology statement for سند:
 * icon cards, horizon timeline, threshold tiles/bar, variables table
 * inside a per-group accordion. Print-friendly (accordions expand).
 */

const GROUPS = [...new Set(FEATURE_DEFS.map((d) => d.groupAr))];

const GROUP_ICONS: Record<string, { icon: React.ReactNode; tone: Tone }> = {
  "التحصيل": { icon: <GraduationCap />, tone: "navy" },
  "السلوك والانضباط": { icon: <CalendarCheck />, tone: "teal" },
  "نمط الحياة": { icon: <HeartPulse />, tone: "rose" },
  "الأسرة": { icon: <Home />, tone: "gold" },
  "الدعم المدرسي": { icon: <School />, tone: "mint" },
  "الدافعية": { icon: <TrendingUp />, tone: "violet" },
  "البيئة": { icon: <Wifi />, tone: "teal" },
  "البيانات الأساسية": { icon: <User />, tone: "navy" },
};

/* Expand closed accordions when printing so nothing is lost on paper. */
const PRINT_OPEN = "[&_.grid]:print:grid-rows-[1fr]";

function Card({
  icon,
  title,
  sub,
  tone,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  sub?: string;
  tone?: Tone;
  children: React.ReactNode;
}) {
  return (
    <section className="editorial-card print-card p-5 sm:p-6">
      <SectionHead icon={icon} title={title} sub={sub} tone={tone} />
      {children}
    </section>
  );
}

export function MethodologyPage() {
  return (
    <div className="space-y-5">
      <section className="editorial-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <BookOpen className="h-6 w-6 text-teal-600" aria-hidden /> المنهجية والحدود
          </h2>
          <button type="button" onClick={() => window.print()}
            className="no-print ms-auto inline-flex items-center gap-1.5 rounded-btn border border-[var(--border-hairline)] px-4 py-2 text-xs font-extrabold hover:border-teal-600 hover:text-teal-700">
            <Printer className="h-4 w-4" aria-hidden /> طباعة البيان المنهجي
          </button>
        </div>
        <p className="mt-2 text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
          إنذار مبكر على بيانات مرجعية، بعتبات واضحة وتحقق معلن — يدعم قرار المرشد ولا يحل
          محله، وأداؤه المحلي يحتاج تحققًا قبل الاعتماد الواسع. الأرقام في «تقييم النموذج»،
          والمراجع في «المصادر».
        </p>
      </section>

      <Card icon={<Database />} title="الأساسيات: مصدر البيانات وعتبات الخطورة" sub="من أين تعلّم النموذج؟ ومتى نتدخل؟" tone="navy">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <IconCard
            icon={<Globe />}
            tone="navy"
            title="بيانات مرجعية مفتوحة"
            text="التدريب والتقييم على UCI Student Performance، لا على بيانات مدرستكم."
          />
          <IconCard
            icon={<EyeOff />}
            tone="teal"
            delay={80}
            title="معرّفات مجهولة STU-XXXX"
            text="الأسماء والصور للعرض المحلي فقط، ولا تُرسل لأي ذكاء اصطناعي خارجي."
          />
          <IconCard
            icon={<TriangleAlert />}
            tone="amber"
            delay={160}
            title="تنبيه نقل"
            text="النتائج إنذار أولي يحتاج تحققًا محليًا قبل أي اعتماد واسع."
          />
        </div>
        <h3 className="mb-3 mt-5 text-base font-extrabold">عتبات الخطورة — احتمال التعثر يحدد مستوى المتابعة</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile value="≥65%" label="خطورة عالية — متابعة مرشد فورية وخطة تحسين" tone="rose" pct={100} />
          <StatTile value="35%–<65%" label="خطورة متوسطة — مراقبة ومتابعة دورية" tone="amber" pct={65} />
          <StatTile value="<35%" label="خطورة منخفضة — متابعة اعتيادية" tone="mint" pct={35} />
        </div>
        {/* Segmented 0–100 scale: widths are the exact threshold ranges. */}
        <div
          className="mt-4 flex h-4 w-full overflow-hidden rounded-full ring-1 ring-[var(--border-hairline)]"
          role="img"
          aria-label="مقياس احتمال التعثر: أقل من 35% منخفضة، من 35% إلى أقل من 65% متوسطة، 65% فأكثر عالية"
        >
          <div className="h-full bg-emerald-600" style={{ width: "35%" }} />
          <div className="h-full bg-amber-500" style={{ width: "30%" }} />
          <div className="h-full bg-rose-600" style={{ width: "35%" }} />
        </div>
        <div className="mt-1.5 flex text-xs font-extrabold text-[var(--text-muted)]" aria-hidden>
          <span className="text-center" style={{ width: "35%" }}>منخفضة</span>
          <span className="text-center" style={{ width: "30%" }}>متوسطة</span>
          <span className="text-center" style={{ width: "35%" }}>عالية</span>
        </div>
        <ul className="mt-4">
          <CheckRow
            icon={<Scale />}
            tone="gold"
            title="عتبات غير متماثلة عمدًا"
            text="إغفال متعثر أكلف من إنذار زائد، وهي قابلة للمعايرة محليًا."
          />
        </ul>
      </Card>

      <section className={`space-y-3 ${PRINT_OPEN}`} aria-label="تفاصيل المنهجية">
      <Accordion icon={<Layers />} tone="violet" title="جدول المتغيرات — مدخلات النموذج ومداها">
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatTile value={String(FEATURE_DEFS.length)} label="متغيرًا مدخلًا" tone="violet" />
          <StatTile value={String(GROUPS.length)} label="مجموعات" tone="navy" />
          <div className="col-span-2 sm:col-span-1">
            <IconCard
              icon={<Target />}
              tone="gold"
              title="الدرجة النهائية هدف"
              text="هي ما نتنبأ به، ولا تدخل النموذج أبدًا."
            />
          </div>
        </div>
        <div className={`space-y-3 ${PRINT_OPEN}`}>
          {GROUPS.map((group) => {
            const defs = FEATURE_DEFS.filter((d) => d.groupAr === group);
            const meta = GROUP_ICONS[group] ?? { icon: <Layers />, tone: "teal" as Tone };
            return (
              <Accordion
                key={group}
                icon={meta.icon}
                tone={meta.tone}
                title={`${group} (${defs.length})`}
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="text-right text-[13px] font-bold text-[var(--text-muted)]">
                        <th className="pb-1.5 font-bold">المتغير</th>
                        <th className="pb-1.5 font-bold">النوع</th>
                        <th className="pb-1.5 font-bold">المدى</th>
                        <th className="pb-1.5 font-bold">ملاحظة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {defs.map((def) => (
                        <tr
                          key={def.key}
                          className="border-t border-[var(--border-hairline)] align-top"
                        >
                          <td className="py-2 font-bold text-[var(--text-primary)]">
                            {def.labelAr}
                          </td>
                          <td className="py-2">{def.kindAr}</td>
                          <td className="py-2 ltr-num">{def.rangeAr}</td>
                          <td className="py-2">{def.noteAr}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Accordion>
            );
          })}
        </div>
      </Accordion>

      <Accordion icon={<FlaskConical />} tone="teal" title="الأفقان: المبكر والمتأخر — متى يتنبأ النموذج؟">
        <Timeline
          steps={[
            {
              icon: <Zap />,
              tone: "teal",
              title: "الأفق المبكر — قبل درجة الفترة الثانية",
              text: "درجة أولى، غياب، سلوك، أسرة. أبكر إنذارًا، وأقل دقة.",
            },
            {
              icon: <Gauge />,
              tone: "navy",
              title: "الأفق المتأخر — يضيف درجة الفترة الثانية",
              text: "أدق، لتأكيد الأولويات لا بديلًا عن المبكر.",
            },
            {
              icon: <ShieldCheck />,
              tone: "gold",
              title: "منع «تسرب المستقبل»",
              text: "فصل الأفقين يعني: لا معلومة لاحقة في تنبؤ مبكر.",
            },
          ]}
        />
      </Accordion>

      <Accordion icon={<Sigma />} tone="navy" title="النماذج — نموذجان قابلان للتفسير">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <IconCard
            icon={<Sigma />}
            tone="navy"
            title="الانحدار اللوجستي"
            text="قابل للتفسير؛ مقاييسه في «تقييم النموذج»."
          />
          <IconCard
            icon={<TreePine />}
            tone="mint"
            delay={80}
            title="الغابة العشوائية"
            text="قابلة للتفسير؛ مقاييسها في «تقييم النموذج»."
          />
        </div>
        <ul className="mt-3">
          <CheckRow
            icon={<Eye />}
            tone="violet"
            title="«أهم أسباب الخطورة» وصف لا إثبات"
            text="تصف سلوك النموذج لهذا الطالب، لا إثبات سبب ولا اتهام."
          />
        </ul>
      </Accordion>

      <Accordion icon={<ShieldCheck />} tone="mint" title="التحقق — كيف نعرف أن الأرقام صادقة؟">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CheckRow icon={<Shuffle />} title="اختبار محجوب" text="تدريب واختبار محجوب ببذرة ثابتة." />
          <CheckRow
            icon={<BarChart3 />}
            title="مقاييس على الاختبار فقط"
            text="الدقة والضبط والاستدعاء وF1 وROC."
          />
          <CheckRow icon={<Layers />} title="جدول التباس" text="بأعداد صريحة، لا نسب فقط." />
          <CheckRow
            icon={<Gauge />}
            title="منحنى معايرة"
            text="الاحتمال المعلن مقابل المشاهد فعليًا."
          />
          <CheckRow
            icon={<Scale />}
            title="فحص عدالة"
            text="الخطورة العالية داخل الفئات ونسبة التفاوت."
          />
          <CheckRow
            icon={<Waves />}
            title="حركة الخطورة شهريًا"
            text="بين لقطتين شهريتين: ارتباط لا سببية."
          />
        </ul>
      </Accordion>

      <Accordion icon={<TriangleAlert />} tone="amber" title="الحدود — ما لا يستطيع النموذج أن يعد به">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <IconCard icon={<Globe />} tone="amber" title="الأداء المحلي غير مضمون" text="حتى يُتحقق منه ببيانات المدرسة." />
          <IconCard icon={<Puzzle />} tone="amber" delay={60} title="متغيرات غائبة" text="تدريس، أسرة، صحة نفسية — قد تؤثر رغم غيابها." />
          <IconCard icon={<MessageSquare />} tone="amber" delay={120} title="إبلاغ ذاتي" text="بعض المتغيرات قابلة للتحيز." />
          <IconCard icon={<User />} tone="amber" title="تقدير لا حكم" text="الاحتمال لطلاب مشابهين، لا حكم على طالب بعينه." />
          <IconCard icon={<RefreshCcw />} tone="amber" delay={60} title="تغيّر السياسات والمناهج" text="قد يتطلب إعادة تدريب ومعايرة." />
          <IconCard icon={<FlaskConical />} tone="amber" delay={120} title="«ماذا لو؟» حساسية نموذج" text="لا وعد بنتيجة واقعية." />
        </div>
      </Accordion>

      <Accordion icon={<HandHeart />} tone="rose" title="الأخلاقيات والخصوصية — المؤشر يرتب الأولويات، والقرار للإنسان">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CheckRow
            icon={<UserCheck />}
            tone="rose"
            title="القرار للإنسان"
            text="المؤشر يرتب الأولويات فقط؛ الاعتماد للمرشد والأخصائي."
          />
          <CheckRow icon={<Ban />} tone="rose" title="لا عقوبة بالمؤشر وحده" text="الغرض دعم مبكر." />
          <CheckRow
            icon={<Lock />}
            tone="navy"
            title="اطلاع محدود وموثق"
            text="ولي الأمر: ابنه فقط. المعلم: فصله فقط. والاطلاع في سجل التدقيق."
          />
          <CheckRow
            icon={<EyeOff />}
            tone="teal"
            title="تصدير بحثي مجهول افتراضيًا"
            text="وفق نظام حماية البيانات الشخصية."
          />
          <CheckRow
            icon={<Scale />}
            tone="gold"
            title="تفاوت كبير يُراجع"
            text="تفاوت كبير بين الفئات يُراجع قبل استمرار الاعتماد."
          />
          <CheckRow
            icon={<CheckCircle2 />}
            tone="mint"
            title="حق المعرفة والمراجعة"
            text="للطالب وولي أمره حق المعرفة وطلب مراجعة بشرية."
          />
        </ul>
      </Accordion>

      </section>
    </div>
  );
}
