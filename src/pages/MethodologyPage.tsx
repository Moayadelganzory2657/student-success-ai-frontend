import {
  BookOpen,
  Database,
  FlaskConical,
  HandHeart,
  Layers,
  Printer,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";
import { FEATURE_DEFS } from "../lib/features";
import { BRAND } from "../lib/brand";

/**
 * «المنهجية والحدود» — static Arabic methodology statement for سند:
 * data source, variables, horizons, thresholds, models, validation,
 * limitations, ethics/privacy, human-in-the-loop. Print-friendly.
 */

const GROUPS = [...new Set(FEATURE_DEFS.map((d) => d.groupAr))];

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Database;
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

export function MethodologyPage() {
  return (
    <div className="space-y-5">
      <section className="editorial-card overflow-hidden">
        <div className="bg-navy-900 px-5 py-5 text-white sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <BookOpen className="h-6 w-6 text-gold-400" aria-hidden /> المنهجية والحدود
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-navy-100">
            بيان منهجي صريح لنظام {BRAND.name} ({BRAND.tagline}): من أين جاءت البيانات،
            وما المتغيرات، وكيف تُحسب الخطورة، وكيف تحققنا من النماذج، وما حدودها،
            وكيف نحمي الطلاب من قرار آلي جائر. صُممت هذه الصفحة لتُطبع وتُرفق بأي
            تقرير رسمي عن النظام.
          </p>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print mt-3 inline-flex items-center gap-1.5 rounded-btn bg-white/10 px-4 py-2 text-xs font-extrabold text-white ring-1 ring-white/25 transition hover:bg-white/20"
          >
            <Printer className="h-4 w-4" aria-hidden /> طباعة البيان المنهجي
          </button>
        </div>
      </section>

      <Section icon={Database} title="مصدر البيانات">
        <p>
          دُرّبت النماذج وقُيّمت على مجموعة بيانات مرجعية مفتوحة لأداء الطلاب
          (UCI Student Performance) تجمع درجات فترتين ودرجة نهائية مع متغيرات
          ديموغرافية وسلوكية وأسرية لطلاب مدارس ثانوية. هي بيانات بحثية منشورة
          لأغراض علمية، وليست بيانات طلاب مدرستكم.
        </p>
        <p>
          عند التشغيل الفعلي تُدخل بيانات طلاب المدرسة عبر جدول البيانات أو الإدخال
          اليدوي، وتُسجَّل بمعرّفات مجهولة (STU-XXXX)؛ الأسماء والصور للعرض المحلي
          فقط ولا تدخل في حساب الخطورة ولا تُرسل إلى أي خدمة ذكاء اصطناعي خارجية.
        </p>
        <p>
          <strong className="text-navy-900">تنبيه نقل:</strong> نموذج دُرّب على سياق
          تعليمي آخر قد لا ينطبق حرفيًا على سياقكم؛ لذلك تُعامل نتائجه كإنذار أولي
          يحتاج تحققًا محليًا متراكمًا (مقارنة التنبؤات بالنتائج الفعلية كل فصل)
          قبل أي اعتماد واسع.
        </p>
      </Section>

      <Section icon={Layers} title="جدول المتغيرات">
        <p>
          المتغيرات المدخلة إلى النموذج ومجموعاتها ومداها وملاحظات تفسيرها. الدرجة
          النهائية هي الهدف المتنبأ به ولا تُستخدم مدخلًا أبدًا.
        </p>
        {GROUPS.map((group) => (
          <div key={group} className="overflow-x-auto">
            <h4 className="mb-1.5 mt-3 text-sm font-extrabold text-navy-900">{group}</h4>
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-right text-[11px] font-bold text-[#64748b]">
                  <th className="pb-1.5 font-bold">المتغير</th>
                  <th className="pb-1.5 font-bold">النوع</th>
                  <th className="pb-1.5 font-bold">المدى</th>
                  <th className="pb-1.5 font-bold">ملاحظة</th>
                </tr>
              </thead>
              <tbody>
                {FEATURE_DEFS.filter((d) => d.groupAr === group).map((def) => (
                  <tr key={def.key} className="border-t border-[#e5eaf1] align-top">
                    <td className="py-2 font-bold text-[#172033]">{def.labelAr}</td>
                    <td className="py-2">{def.kindAr}</td>
                    <td className="py-2 ltr-num">{def.rangeAr}</td>
                    <td className="py-2">{def.noteAr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </Section>

      <Section icon={FlaskConical} title="الأفقان: المبكر والمتأخر">
        <p>
          <strong className="text-navy-900">الأفق المبكر</strong> يتنبأ قبل توفر درجة
          الفترة الثانية، مستخدمًا درجة الفترة الأولى والغياب والسلوك والأسرة. قيمته
          في الوقت: يمنح المرشد أسابيع للتدخل قبل تفاقم التعثر، وثمنه دقة أقل.
        </p>
        <p>
          <strong className="text-navy-900">الأفق المتأخر</strong> يضيف درجة الفترة
          الثانية، فيرتفع الأداء عادة بشكل ملحوظ، لكنه يصل متأخرًا نسبيًا؛ يُستخدم
          لتأكيد أولويات المتابعة لا كبديل عن الإنذار المبكر.
        </p>
        <p>
          فصل الأفقين يمنع «تسرب المستقبل»: لا يجوز أن يستخدم تنبؤ مبكر معلومة لم
          تكن متاحة وقت اتخاذ القرار، وإلا بدا الأداء في التقييم أفضل من الواقع.
        </p>
      </Section>

      <Section icon={SlidersHorizontal} title="عتبات الخطورة">
        <ul className="space-y-1.5">
          <li>
            <strong className="text-rose-700">خطورة عالية:</strong> احتمال تعثر{" "}
            <span className="ltr-num font-bold">65%</span> فأكثر — متابعة مرشد فورية
            وخطة تحسين.
          </li>
          <li>
            <strong className="text-amber-700">خطورة متوسطة:</strong> من{" "}
            <span className="ltr-num font-bold">35%</span> إلى أقل من{" "}
            <span className="ltr-num font-bold">65%</span> — مراقبة ومتابعة دورية.
          </li>
          <li>
            <strong className="text-teal-700">خطورة منخفضة:</strong> أقل من{" "}
            <span className="ltr-num font-bold">35%</span> — متابعة اعتيادية.
          </li>
        </ul>
        <p>
          العتبات غير متماثلة عمدًا: كلفة إغفال طالب متعثر (سلبي خاطئ) أعلى تربويًا
          من كلفة إنذار زائد يستهلك متابعة إضافية، لذا تبدأ المراقبة من عتبة منخفضة
          نسبيًا بينما تبقى «عالية» محفوظة للأوضح خطرًا. العتبات قابلة للمعايرة
          محليًا مع تراكم بيانات المدرسة الفعلية.
        </p>
      </Section>

      <Section icon={Scale} title="النماذج">
        <p>
          يُقارن النظام بين نموذجين قابلين للتفسير:{" "}
          <strong className="text-navy-900">الانحدار اللوجستي</strong> (خطي،
          معاملاته قابلة للقراءة مباشرة) و
          <strong className="text-navy-900">الغابة العشوائية</strong> (أشجار قرار
          متعددة تلتقط علاقات غير خطية). تُعرض مقاييس كليهما في صفحة «تقييم
          النموذج» حتى لا يُخفى نموذج أضعف خلف آخر أقوى.
        </p>
        <p>
          تفسير خطورة كل طالب («أهم أسباب الخطورة» في ملفه) إسناد محلي يصف ما دفع
          النموذج لرفع الاحتمال أو خفضه لهذا الطالب تحديدًا؛ هو وصف لسلوك النموذج
          لا إثبات لسبب واقعي، ولا يجوز تحويله إلى اتهام للطالب أو أسرته.
        </p>
      </Section>

      <Section icon={ShieldCheck} title="التحقق">
        <ul className="list-inside list-disc space-y-1.5">
          <li>تقسيم البيانات إلى تدريب واختبار محجوب، ببذرة عشوائية ثابتة لإعادة إنتاج النتائج.</li>
          <li>قياس الدقة والضبط والاستدعاء وF1 ومساحة منحنى ROC على مجموعة الاختبار فقط.</li>
          <li>مصفوفة التباس بأعداد صريحة، لا بنسب مجردة، حتى يظهر حجم الأخطاء فعليًا.</li>
          <li>منحنى معايرة للتحقق أن الاحتمالات المعلنة تطابق المعدلات المشاهدة.</li>
          <li>فحص عدالة: معدل الخطورة العالية داخل الفئات الديموغرافية ونسبة التفاوت بينها.</li>
          <li>قياس حركة الخطورة بين لقطتين شهريتين كمؤشر أثر للتدخلات، مع التصريح أنه ارتباط لا سببية.</li>
        </ul>
      </Section>

      <Section icon={TriangleAlert} title="الحدود">
        <ul className="list-inside list-disc space-y-1.5">
          <li>البيانات المرجعية من سياق تعليمي وزمني مختلف؛ الأداء المحلي غير مضمون حتى يُتحقق منه ببيانات المدرسة.</li>
          <li>المتغيرات المتاحة لا تلتقط كل شيء: جودة التدريس، أحداث أسرية طارئة، صحة نفسية — غيابها من النموذج لا يعني غياب أثرها.</li>
          <li>بعض المتغيرات إبلاغ ذاتي من الطالب (المذاكرة، الصحة، العلاقات) وقابلة للتحيز.</li>
          <li>الاحتمال تقدير جماعي لطلاب مشابهين، لا قدر محتوم لطالب بعينه؛ طالب بخطورة 80% قد ينجح، وآخر بـ20% قد يتعثر.</li>
          <li>إذا تغيرت سياسات المدرسة أو المناهج، قد تتقادم علاقات النموذج وتحتاج إعادة تدريب ومعايرة.</li>
          <li>المحاكاة «ماذا لو؟» تستكشف حساسية النموذج، ولا تعد بأن تغيير الغياب أو المذاكرة سيحقق الانخفاض نفسه واقعيًا.</li>
        </ul>
      </Section>

      <Section icon={HandHeart} title="الأخلاقيات والخصوصية والإنسان في الحلقة">
        <ul className="list-inside list-disc space-y-1.5">
          <li>
            <strong className="text-navy-900">القرار للإنسان:</strong> مؤشر الخطورة
            يرتب أولويات المراجعة فقط. الاعتماد النهائي لخطة التحسين وأي إجراء بحق
            الطالب للمرشد والأخصائي بعد مقابلة الطالب ومراجعة ظروفه.
          </li>
          <li>لا عقوبات ولا حرمان من أنشطة بناءً على مؤشر الخطورة وحده؛ الغرض دعم مبكر لا وصم.</li>
          <li>ولي الأمر يرى ملف ابنه فقط، والمعلم يرى فصله، وسجل التدقيق يوثق الاطلاع والإجراءات الحساسة.</li>
          <li>التصدير البحثي مجهول الهوية افتراضيًا (معرّفات مستعارة بلا أسماء)، وفق نظام حماية البيانات الشخصية.</li>
          <li>فحص العدالة دوري: إذا ظهر تفاوت كبير بين فئات، يُراجع قبل استمرار الاعتماد على النموذج.</li>
          <li>حق الطالب وولي أمره في معرفة أن نظامًا مساندًا يستخدم، وفي طلب مراجعة بشرية لأي استنتاج يخصه.</li>
        </ul>
      </Section>

      <p className="px-1 text-xs leading-relaxed text-[#64748b]">
        هذا البيان يصف منهجية النظام وحدوده كما هي مصممة؛ أرقام الأداء الفعلية في
        صفحة «تقييم النموذج»، ومصادر الأدبيات والبيانات في صفحة «المصادر».
      </p>
    </div>
  );
}
