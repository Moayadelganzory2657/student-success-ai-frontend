import { useMemo, useState } from "react";
import {
  BookMarked,
  BookOpen,
  CalendarRange,
  Database,
  ExternalLink,
  LayoutGrid,
  Link2,
  Scale,
  Search,
  SearchX,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import {
  SOURCE_CATEGORIES,
  SOURCES,
  type SourceCategoryId,
  type SourceType,
} from "../lib/sources";
import { Accordion, IconBadge, type Tone } from "../components/visual";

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

const CATEGORY_TONES: Record<SourceCategoryId, Tone> = {
  data: "teal",
  "early-warning": "rose",
  books: "gold",
  privacy: "mint",
  tools: "navy",
};

const TYPE_STYLES: Record<SourceType, string> = {
  "ورقة": "bg-ai-500/10 text-ai-600 dark:text-ai-100",
  "كتاب": "bg-gold-400/20 text-[#92600a] dark:text-gold-400",
  "بيانات": "bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300",
  "دليل": "bg-navy-50 text-navy-700 dark:bg-white/10 dark:text-navy-100",
  "توثيق": "bg-navy-100 text-navy-800 dark:bg-white/10 dark:text-navy-100",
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

  const chipClass = (active: boolean) =>
    active
      ? "inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-extrabold text-white dark:bg-teal-600"
      : "inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-xs font-bold text-navy-800 transition hover:border-teal-600 hover:text-teal-700 dark:text-navy-100 dark:hover:text-teal-300";

  return (
    <div className="space-y-5">
      <section className="editorial-card overflow-hidden">
        <div className="px-5 pt-5 sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <BookMarked className="h-6 w-6 text-teal-600" aria-hidden />
            المصادر الأساسية
          </h2>
          <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">
            مراجع البيانات والأدبيات والخصوصية والأدوات — المؤشر احتمالي مساند لا حكم نهائي.
          </p>
        </div>

        {/* البحث والتصفية */}
        <div className="space-y-3 px-5 py-4 sm:px-6">
          <label className="relative block">
            <span className="sr-only">ابحث في المصادر</span>
            <Search
              className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-[var(--text-secondary)]"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث بعنوان أو مؤلف أو كلمة مفتاحية…"
              className="w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2.5 pe-3 ps-9 text-sm text-navy-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 dark:text-white"
            />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="تصفية المصادر حسب الفئة">
            <button
              type="button"
              onClick={() => setFilter("all")}
              aria-pressed={filter === "all"}
              className={chipClass(filter === "all")}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
              الكل ({SOURCES.length})
            </button>
            {SOURCE_CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category.id];
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setFilter(category.id)}
                  aria-pressed={filter === category.id}
                  className={chipClass(filter === category.id)}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {category.labelAr} ({counts.get(category.id) ?? 0})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {visible.length === 0 && (
        <section className="editorial-card p-8 text-center">
          <div className="flex justify-center">
            <IconBadge icon={<SearchX />} tone="amber" size="lg" />
          </div>
          <p className="mt-3 font-display text-base font-extrabold text-navy-900 dark:text-white">
            لا مصادر مطابقة لبحثك
          </p>
          <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">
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

      {visible.length > 0 && (
      <section className="editorial-card space-y-3 p-5 sm:p-6" aria-label="قائمة المصادر">
      {visibleCategories.map((category) => {
        const Icon = CATEGORY_ICONS[category.id];
        const items = visible.filter((source) => source.category === category.id);
        return (
          <Accordion
            key={`${category.id}-${filter}-${query.trim() ? "q" : ""}`}
            icon={<Icon />}
            tone={CATEGORY_TONES[category.id]}
            title={`${category.labelAr} (${items.length}) — ${category.hintAr}`}
            defaultOpen={filter !== "all" || query.trim() !== ""}
          >
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {items.map((source, i) => (
                <article
                  key={source.id}
                  className="tilt-card anim-rise flex flex-col rounded-[20px] bg-[var(--surface-elevated)] p-4 ring-1 ring-[var(--border-hairline)]"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  <div className="mb-2.5 flex items-center gap-2">
                    <IconBadge icon={<Icon />} tone={CATEGORY_TONES[category.id]} />
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[13px] font-extrabold ${TYPE_STYLES[source.type]}`}
                    >
                      {source.type}
                    </span>
                    <span className="ms-auto inline-flex items-center gap-1 text-xs font-bold text-[var(--text-secondary)]">
                      <CalendarRange className="h-3.5 w-3.5" aria-hidden />
                      <span className="ltr-num">{source.year}</span>
                    </span>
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
                  <p dir="auto" className="text-xs font-semibold text-[var(--text-secondary)]">
                    {source.venue}
                  </p>

                  <p className="mt-3 flex-1 border-t border-[var(--border-hairline)] pt-3 text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
                    {source.usefulnessAr}
                  </p>

                  {source.url ? (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-3 inline-flex items-center gap-1.5 self-start rounded-btn bg-teal-50 px-3 py-1.5 text-xs font-extrabold text-teal-700 transition hover:bg-teal-600 hover:text-white dark:bg-teal-400/10 dark:text-teal-300 dark:hover:bg-teal-600 dark:hover:text-white"
                    >
                      <Link2 className="h-3.5 w-3.5" aria-hidden />
                      فتح المصدر
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  ) : (
                    <span className="mt-3 inline-flex items-center gap-1.5 self-start px-1 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                      <Scale className="h-3.5 w-3.5" aria-hidden />
                      مرجع مطبوع — ابحث عنه بعنوانه
                    </span>
                  )}
                </article>
              ))}
            </div>
          </Accordion>
        );
      })}
      </section>
      )}

    </div>
  );
}
