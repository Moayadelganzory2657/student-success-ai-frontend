import { useMemo, useState } from "react";
import {
  BookMarked,
  BookOpen,
  Database,
  ExternalLink,
  FileText,
  Scale,
  Search,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import {
  SOURCE_CATEGORIES,
  SOURCES,
  type SourceCategoryId,
  type SourceType,
} from "../lib/sources";

/**
 * صفحة «المصادر» — مراجع أساسية منتقاة يقوم عليها نظام سند:
 * بيانات ونماذج، أدبيات إنذار مبكر، كتب، خصوصية، وتوثيق الأدوات.
 * بيانات ثابتة من src/lib/sources.ts، بلا أي اتصال بالخادم.
 */

const CATEGORY_ICONS: Record<SourceCategoryId, typeof Database> = {
  data: Database,
  "early-warning": BookOpen,
  books: BookMarked,
  privacy: ShieldCheck,
  tools: Wrench,
};

const TYPE_STYLES: Record<SourceType, string> = {
  "ورقة": "bg-ai-500/10 text-ai-600",
  "كتاب": "bg-gold-400/20 text-[#92600a]",
  "بيانات": "bg-teal-50 text-teal-700",
  "دليل": "bg-navy-50 text-navy-700",
  "توثيق": "bg-navy-100 text-navy-800",
};

type Filter = "all" | SourceCategoryId;

export function SourcesPage() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(() => {
    const map = new Map<SourceCategoryId, number>();
    for (const source of SOURCES) {
      map.set(source.category, (map.get(source.category) ?? 0) + 1);
    }
    return map;
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return SOURCES.filter((source) => {
      if (filter !== "all" && source.category !== filter) return false;
      if (!needle) return true;
      const haystack = [
        source.title,
        source.authors,
        source.venue,
        source.usefulnessAr,
        source.type,
        String(source.year),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [query, filter]);

  const visibleCategories = SOURCE_CATEGORIES.filter(
    (category) =>
      (filter === "all" || filter === category.id) &&
      visible.some((source) => source.category === category.id)
  );

  return (
    <div className="space-y-5">
      {/* ترويسة الصفحة */}
      <section className="editorial-card overflow-hidden">
        <div className="bg-navy-900 px-5 py-5 text-white sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <BookMarked className="h-6 w-6 text-gold-400" aria-hidden />
            المصادر الأساسية
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-navy-100">
            المراجع العلمية والتقنية التي يقوم عليها نظام سند: بيانات النموذج،
            وأدبيات الإنذار المبكر والتنبؤ بتعثر الطلاب، وكتب تأسيسية،
            وأطر حماية الخصوصية، وتوثيق الأدوات المستخدمة. كل مصدر معه سطر
            يوضح فائدته العملية للنظام.
          </p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-gold-400">
            <FileText className="h-3.5 w-3.5" aria-hidden />
            {SOURCES.length} مصدرًا منتقى في {SOURCE_CATEGORIES.length} فئات
          </p>
        </div>

        {/* البحث والتصفية */}
        <div className="space-y-3 px-5 py-4 sm:px-6">
          <label className="relative block">
            <span className="sr-only">ابحث في المصادر</span>
            <Search
              className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-[#64748b]"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث بعنوان أو مؤلف أو كلمة مفتاحية…"
              className="w-full rounded-btn border border-[#e5eaf1] bg-white py-2.5 pe-3 ps-9 text-sm text-navy-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="تصفية المصادر حسب الفئة">
            <button
              type="button"
              onClick={() => setFilter("all")}
              aria-pressed={filter === "all"}
              className={
                filter === "all"
                  ? "rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-extrabold text-white"
                  : "rounded-full border border-[#e5eaf1] bg-white px-3.5 py-1.5 text-xs font-bold text-navy-800 transition hover:border-teal-600 hover:text-teal-700 dark:border-white/10 dark:bg-white/5 dark:text-navy-100"
              }
            >
              الكل ({SOURCES.length})
            </button>
            {SOURCE_CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setFilter(category.id)}
                aria-pressed={filter === category.id}
                className={
                  filter === category.id
                    ? "rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-extrabold text-white"
                    : "rounded-full border border-[#e5eaf1] bg-white px-3.5 py-1.5 text-xs font-bold text-navy-800 transition hover:border-teal-600 hover:text-teal-700 dark:border-white/10 dark:bg-white/5 dark:text-navy-100"
                }
              >
                {category.labelAr} ({counts.get(category.id) ?? 0})
              </button>
            ))}
          </div>
        </div>
      </section>

      {visible.length === 0 && (
        <section className="editorial-card p-8 text-center">
          <p className="font-display text-base font-extrabold text-navy-900 dark:text-white">
            لا مصادر مطابقة لبحثك
          </p>
          <p className="mt-1 text-sm text-[#64748b]">
            جرّب كلمة أخرى أو أعد التصفية إلى «الكل».
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
            className="btn-primary mt-4 px-5 py-2.5 text-sm font-extrabold"
          >
            عرض كل المصادر
          </button>
        </section>
      )}

      {visibleCategories.map((category) => {
        const Icon = CATEGORY_ICONS[category.id];
        const items = visible.filter((source) => source.category === category.id);
        return (
          <section key={category.id} aria-label={category.labelAr}>
            <header className="mb-3 flex flex-wrap items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-btn bg-teal-50 text-teal-700 dark:bg-teal-600/15">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-lg font-extrabold leading-tight text-navy-900 dark:text-white">
                  {category.labelAr}
                </h3>
                <p className="text-xs text-[#64748b]">{category.hintAr}</p>
              </div>
              <span className="ms-auto rounded-full bg-navy-50 px-2.5 py-1 text-xs font-bold text-navy-700 dark:bg-white/10 dark:text-navy-100">
                {items.length} مصدر
              </span>
            </header>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {items.map((source) => (
                <article
                  key={source.id}
                  className="editorial-card flex flex-col p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[13px] font-extrabold ${TYPE_STYLES[source.type]}`}
                    >
                      {source.type}
                    </span>
                    <span className="ltr-num text-xs font-bold text-[#64748b]">
                      {source.year}
                    </span>
                    <span className="ms-auto h-1.5 w-8 rounded-full bg-gold-400" aria-hidden />
                  </div>

                  <h4
                    dir="auto"
                    className="font-display text-[15px] font-extrabold leading-snug text-navy-900 dark:text-white"
                  >
                    {source.title}
                  </h4>
                  <p dir="auto" className="mt-1 text-xs font-semibold text-navy-700 dark:text-navy-100">
                    {source.authors}
                  </p>
                  <p dir="auto" className="text-xs text-[#64748b]">
                    {source.venue}
                  </p>

                  <p className="mt-3 flex-1 border-t border-[#e5eaf1] pt-3 text-sm leading-relaxed text-[#475569] dark:border-white/10 dark:text-navy-100">
                    {source.usefulnessAr}
                  </p>

                  {source.url ? (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-3 inline-flex items-center gap-1.5 self-start rounded-btn bg-teal-50 px-3 py-1.5 text-xs font-extrabold text-teal-700 transition hover:bg-teal-600 hover:text-white dark:bg-teal-600/15"
                    >
                      فتح المصدر
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  ) : (
                    <span className="mt-3 inline-flex items-center gap-1.5 self-start px-1 py-1.5 text-xs font-semibold text-[#94a3b8]">
                      <Scale className="h-3.5 w-3.5" aria-hidden />
                      مرجع مطبوع — ابحث عنه بعنوانه
                    </span>
                  )}
                </article>
              ))}
            </div>
          </section>
        );
      })}

      <p className="px-1 text-xs leading-relaxed text-[#64748b]">
        ملاحظة منهجية: التنبؤ في سند مؤشر احتمالي مساند لا حكم نهائي على
        الطالب؛ تؤكد الأدبيات أعلاه أن قيمة الإنذار المبكر تتحقق بالتدخل
        والدعم والمراجعة البشرية، مع حماية خصوصية بيانات الطلاب.
      </p>
    </div>
  );
}
