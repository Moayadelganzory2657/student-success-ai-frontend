/**
 * مصادر «سند» الأساسية المنتقاة — بيانات ثابتة في الواجهة، بلا أي اتصال
 * بالخادم. مراجع علمية وتقنية عامة فقط: لا محتوى مقررات ولا محاضرات.
 * الروابط مقصورة على عناوين مستقرة واثقة (DOI أو توثيق رسمي).
 */

export type SourceCategoryId =
  | "data"
  | "early-warning"
  | "books"
  | "privacy"
  | "tools";

export type SourceType = "ورقة" | "كتاب" | "بيانات" | "دليل" | "توثيق";

export interface SourceItem {
  id: string;
  category: SourceCategoryId;
  type: SourceType;
  /** العنوان الأصلي كما نُشر. */
  title: string;
  authors: string;
  year: number;
  venue: string;
  /** سطر عربي واحد: لماذا يفيد نظام سند؟ */
  usefulnessAr: string;
  url?: string;
}

export const SOURCE_CATEGORIES: { id: SourceCategoryId; labelAr: string; hintAr: string }[] = [
  { id: "data", labelAr: "بيانات ونماذج", hintAr: "مجموعة البيانات والنماذج التي يقوم عليها التنبؤ" },
  { id: "early-warning", labelAr: "أدبيات الإنذار المبكر", hintAr: "أبحاث التنبؤ بتعثر الطلاب والتدخل المبكر" },
  { id: "books", labelAr: "كتب أساسية", hintAr: "مراجع تأسيسية في التعلم الآلي والتعليم" },
  { id: "privacy", labelAr: "خصوصية وأخلاقيات", hintAr: "حماية بيانات الطلاب والاستخدام المسؤول للذكاء الاصطناعي" },
  { id: "tools", labelAr: "أدوات وتقنيات مستخدمة", hintAr: "التوثيق الرسمي لتقنيات بناء النظام" },
];

export const SOURCES: SourceItem[] = [
  // ١) بيانات ونماذج
  {
    id: "uci-student-performance",
    category: "data",
    type: "بيانات",
    title: "Student Performance",
    authors: "Paulo Cortez & Alice Silva",
    year: 2008,
    venue: "UCI Machine Learning Repository",
    usefulnessAr: "مجموعة البيانات الأصلية التي دُرّب عليها نموذج سند: درجات وعوامل اجتماعية وسلوكية لطلاب ثانوي.",
    url: "https://doi.org/10.24432/C5TG7T",
  },
  {
    id: "cortez-silva-2008",
    category: "data",
    type: "ورقة",
    title: "Using Data Mining to Predict Secondary School Student Performance",
    authors: "Paulo Cortez & Alice Silva",
    year: 2008,
    venue: "EUROSIS — Future Business Technology Conference",
    usefulnessAr: "الورقة المؤسسة لبيانات الأداء: أثبتت أن الدرجات السابقة والغياب أقوى مؤشرات التنبؤ بالدرجة النهائية.",
  },
  {
    id: "scikit-learn",
    category: "data",
    type: "توثيق",
    title: "scikit-learn: Machine Learning in Python",
    authors: "Pedregosa et al.",
    year: 2011,
    venue: "Journal of Machine Learning Research / التوثيق الرسمي",
    usefulnessAr: "مكتبة النماذج المستخدمة في سند (الانحدار اللوجستي والغابة العشوائية) وتقييمها.",
    url: "https://scikit-learn.org/stable/",
  },

  // ٢) أدبيات الإنذار المبكر والتنبؤ بتعثر الطلاب
  {
    id: "allensworth-easton-2007",
    category: "early-warning",
    type: "ورقة",
    title: "What Matters for Staying On-Track and Graduating in Chicago Public High Schools",
    authors: "Elaine Allensworth & John Easton",
    year: 2007,
    venue: "Consortium on Chicago School Research",
    usefulnessAr: "أصل مؤشر «على المسار»: الرسوب والحضور في أول سنة ثانوي يتنبآن بالتخرج بدقة عالية.",
  },
  {
    id: "balfanz-herzog-maciver-2007",
    category: "early-warning",
    type: "ورقة",
    title: "Preventing Student Disengagement and Keeping Students on the Graduation Path in Urban Middle-Grades Schools",
    authors: "Robert Balfanz, Liza Herzog & Douglas Mac Iver",
    year: 2007,
    venue: "Educational Psychologist, 42(4)",
    usefulnessAr: "مؤشرات الإنذار الثلاثة الشهيرة ABC: الحضور والسلوك والدرجات — أساس تصنيف خطورة سند.",
    url: "https://doi.org/10.1080/00461520701621079",
  },
  {
    id: "bowers-sprott-taff-2013",
    category: "early-warning",
    type: "ورقة",
    title: "Do We Know Who Will Drop Out? A Review of the Predictors of Dropping Out of High School",
    authors: "Alex Bowers, Ryan Sprott & Sherry Taff",
    year: 2013,
    venue: "The High School Journal, 96(2)",
    usefulnessAr: "مراجعة شاملة لعوامل التنبؤ بالتسرب؛ تنبّه إلى حدود الدقة وضرورة المراجعة البشرية.",
  },
  {
    id: "maciver-messel-2013",
    category: "early-warning",
    type: "ورقة",
    title: "The ABCs of Keeping On Track to Graduation: Research Findings and Tools for Educators",
    authors: "Douglas Mac Iver & Matthew Messel",
    year: 2013,
    venue: "Journal of Education for Students Placed at Risk, 18(1)",
    usefulnessAr: "كيف تتحول مؤشرات الإنذار إلى أدوات متابعة عملية للمعلم والمرشد داخل المدرسة.",
  },
  {
    id: "romero-ventura-2010",
    category: "early-warning",
    type: "ورقة",
    title: "Educational Data Mining: A Review of the State of the Art",
    authors: "Cristóbal Romero & Sebastián Ventura",
    year: 2010,
    venue: "WIREs Data Mining and Knowledge Discovery, 1(1)",
    usefulnessAr: "المسح المرجعي لتنقيب البيانات التعليمية: التنبؤ بالأداء واكتشاف الطلاب المعرضين للتعثر.",
    url: "https://doi.org/10.1002/widm.10",
  },
  {
    id: "baker-yacef-2009",
    category: "early-warning",
    type: "ورقة",
    title: "The State of Educational Data Mining in 2009: A Review and Future Visions",
    authors: "Ryan Baker & Kalina Yacef",
    year: 2009,
    venue: "Journal of Educational Data Mining, 1(1)",
    usefulnessAr: "ورقة تأسيسية لمجال تنقيب البيانات التعليمية وأخلاقيات استخدامه مع الطلاب.",
  },
  {
    id: "siemens-long-2011",
    category: "early-warning",
    type: "ورقة",
    title: "Penetrating the Fog: Analytics in Learning and Education",
    authors: "George Siemens & Phil Long",
    year: 2011,
    venue: "EDUCAUSE Review, 46(5)",
    usefulnessAr: "إطار تحليلات التعلم: تحويل بيانات الطالب إلى تدخل مبكر مسؤول لا مجرد أرقام.",
    url: "https://er.educause.edu/articles/2011/9/penetrating-the-fog-analytics-in-learning-and-education",
  },
  {
    id: "namoun-alshanqiti-2021",
    category: "early-warning",
    type: "ورقة",
    title: "Predicting Student Performance Using Data Mining and Learning Analytics Techniques: A Systematic Literature Review",
    authors: "Abdallah Namoun & Abdullah Alshanqiti",
    year: 2021,
    venue: "Applied Sciences, 11(1)",
    usefulnessAr: "مراجعة منهجية حديثة لنماذج التنبؤ بأداء الطلاب وأهم المتغيرات المؤثرة فيها.",
    url: "https://doi.org/10.3390/app11010237",
  },
  {
    id: "jokhan-2019",
    category: "early-warning",
    type: "ورقة",
    title: "Early Warning System as a Predictor of Student Performance in Higher Education Institution",
    authors: "Anita Jokhan, Kabir Mamun, Chandana Withanage & Anuradha Amarasinghe",
    year: 2019,
    venue: "Assessment & Evaluation in Higher Education, 44(3)",
    usefulnessAr: "دليل عملي أن أنظمة الإنذار المبكر تحسّن الأداء حين تقترن بتدخل ودعم فعليين.",
  },

  // ٣) كتب أساسية
  {
    id: "esl",
    category: "books",
    type: "كتاب",
    title: "The Elements of Statistical Learning",
    authors: "Trevor Hastie, Robert Tibshirani & Jerome Friedman",
    year: 2009,
    venue: "Springer (الطبعة الثانية)",
    usefulnessAr: "المرجع الأعمق لنماذج سند: الانحدار اللوجستي والغابات العشوائية والتحقق المتقاطع.",
    url: "https://hastie.su.domains/ElemStatLearn/",
  },
  {
    id: "islr",
    category: "books",
    type: "كتاب",
    title: "An Introduction to Statistical Learning",
    authors: "Gareth James, Daniela Witten, Trevor Hastie, Robert Tibshirani & Jonathan Taylor",
    year: 2023,
    venue: "Springer (طبعة بايثون)",
    usefulnessAr: "مدخل عملي واضح لبناء نماذج التنبؤ وتقييمها وتفسيرها دون إفراط في التعقيد.",
    url: "https://www.statlearning.com/",
  },
  {
    id: "bishop-prml",
    category: "books",
    type: "كتاب",
    title: "Pattern Recognition and Machine Learning",
    authors: "Christopher Bishop",
    year: 2006,
    venue: "Springer",
    usefulnessAr: "الأساس الاحتمالي لفهم مخرجات النموذج كاحتمالات خطورة لا أحكام قاطعة.",
  },
  {
    id: "provost-fawcett",
    category: "books",
    type: "كتاب",
    title: "Data Science for Business",
    authors: "Foster Provost & Tom Fawcett",
    year: 2013,
    venue: "O'Reilly Media",
    usefulnessAr: "ربط النموذج بالقرار: عتبات الخطورة وتكلفة الخطأ وتحويل التنبؤ إلى إجراء.",
  },
  {
    id: "hattie-visible-learning",
    category: "books",
    type: "كتاب",
    title: "Visible Learning",
    authors: "John Hattie",
    year: 2009,
    venue: "Routledge",
    usefulnessAr: "ما الذي ينفع فعلًا في تحسين تعلم الطالب — مرجع لاختيار تدخلات خطط التحسين.",
  },
  {
    id: "dweck-mindset",
    category: "books",
    type: "كتاب",
    title: "Mindset: The New Psychology of Success",
    authors: "Carol Dweck",
    year: 2006,
    venue: "Random House",
    usefulnessAr: "عقلية النمو: لغة داعمة في التقارير والتوصيات بدل وصم الطالب بالفشل.",
  },

  // ٤) خصوصية وأخلاقيات
  {
    id: "pdpl",
    category: "privacy",
    type: "دليل",
    title: "نظام حماية البيانات الشخصية (PDPL)",
    authors: "الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا)",
    year: 2023,
    venue: "المملكة العربية السعودية",
    usefulnessAr: "الإطار النظامي لمعالجة بيانات الطلاب: الغرض المحدد والحد الأدنى من البيانات والموافقة.",
    url: "https://sdaia.gov.sa/",
  },
  {
    id: "ferpa",
    category: "privacy",
    type: "دليل",
    title: "Family Educational Rights and Privacy Act (FERPA)",
    authors: "U.S. Department of Education — Student Privacy Policy Office",
    year: 1974,
    venue: "الولايات المتحدة",
    usefulnessAr: "نموذج عالمي لحقوق الأسرة في سجلات الطالب وحدود مشاركتها مع المعلمين.",
    url: "https://studentprivacy.ed.gov/ferpa",
  },
  {
    id: "unesco-ai-education",
    category: "privacy",
    type: "دليل",
    title: "Guidance for Generative AI in Education and Research",
    authors: "UNESCO",
    year: 2023,
    venue: "منظمة الأمم المتحدة للتربية والعلم والثقافة",
    usefulnessAr: "إرشادات الاستخدام المسؤول للذكاء الاصطناعي التوليدي في التعليم وحماية المتعلم.",
    url: "https://www.unesco.org/en/articles/guidance-generative-ai-education-and-research",
  },

  // ٥) أدوات وتقنيات مستخدمة
  {
    id: "fastapi-docs",
    category: "tools",
    type: "توثيق",
    title: "FastAPI Documentation",
    authors: "Sebastián Ramírez وفريق FastAPI",
    year: 2018,
    venue: "التوثيق الرسمي",
    usefulnessAr: "إطار الخادم الخلفي في سند: واجهات التنبؤ والتقارير والتحقق من المدخلات.",
    url: "https://fastapi.tiangolo.com/",
  },
  {
    id: "react-docs",
    category: "tools",
    type: "توثيق",
    title: "React Documentation",
    authors: "Meta وفريق React",
    year: 2013,
    venue: "التوثيق الرسمي",
    usefulnessAr: "مكتبة بناء واجهة سند العربية وتجربة الاستخدام من اليمين لليسار.",
    url: "https://react.dev/",
  },
  {
    id: "google-sheets-api",
    category: "tools",
    type: "توثيق",
    title: "Google Sheets API",
    authors: "Google for Developers",
    year: 2016,
    venue: "التوثيق الرسمي",
    usefulnessAr: "مزامنة بيانات الطلاب ونتائج الذكاء الاصطناعي بين سند وجداول بيانات جوجل.",
    url: "https://developers.google.com/sheets/api",
  },
  {
    id: "apps-script",
    category: "tools",
    type: "توثيق",
    title: "Google Apps Script",
    authors: "Google for Developers",
    year: 2009,
    venue: "التوثيق الرسمي",
    usefulnessAr: "أتمتة الجدول: الصلاحيات والبريد الشهري والتقويم والجدولة التلقائية.",
    url: "https://developers.google.com/apps-script",
  },
  {
    id: "gemini-api",
    category: "tools",
    type: "توثيق",
    title: "Gemini API Documentation",
    authors: "Google AI for Developers",
    year: 2023,
    venue: "التوثيق الرسمي",
    usefulnessAr: "صياغة نصوص تقارير الطلاب الشهرية وملخصات الإدارة بلغة عربية مهنية.",
    url: "https://ai.google.dev/gemini-api/docs",
  },
  {
    id: "reportlab",
    category: "tools",
    type: "توثيق",
    title: "ReportLab PDF Library",
    authors: "ReportLab Inc.",
    year: 2000,
    venue: "التوثيق الرسمي",
    usefulnessAr: "توليد تقارير PDF الشهرية بهوية سند مع رمز التحقق ورقم التقرير.",
    url: "https://docs.reportlab.com/",
  },
];
