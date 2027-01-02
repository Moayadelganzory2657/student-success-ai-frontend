import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  GraduationCap,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { Counter, Reveal, useParallaxScene } from "../components/motion";
import { studentName } from "../components/widgets";
import { classLabelAr, isRiskLevel } from "../lib/arabic";
import {
  useStructure,
  type StructureClass,
  type StructurePerson,
} from "../api/notificationsStructure";
import type { CohortStudentItem } from "../types/api";

/**
 * هيكل المدرسة: الصفوف والفصول والمعلمون والمشرفون في بطاقات مرتبطة
 * بالطلاب (النقر على طالب يفتح ملفه). المصدر GET /api/v1/structure،
 * وعند غيابه يُشتق الهيكل من بيانات الطلاب المحمّلة مع إفصاح واضح.
 */
export function StructurePage({
  cohortStudents,
  onOpenProfile,
}: {
  cohortStudents: CohortStudentItem[];
  onOpenProfile: (student: CohortStudentItem) => void;
}) {
  const { structure, loading, refresh } = useStructure(cohortStudents);
  const [query, setQuery] = useState("");
  const [openClass, setOpenClass] = useState<string | null>(null);
  const sceneRef = useParallaxScene<HTMLDivElement>(4);

  const studentById = useMemo(() => {
    const map = new Map<string, CohortStudentItem>();
    for (const st of cohortStudents) if (!map.has(st.student_id)) map.set(st.student_id, st);
    return map;
  }, [cohortStudents]);

  const q = query.trim();
  const matches = (text: string) => !q || text.includes(q);

  const grades = structure.grades
    .map((g) => ({
      ...g,
      classes: g.classes.filter(
        (c) =>
          matches(g.name) ||
          matches(c.name) ||
          c.teacherNames.some(matches) ||
          c.supervisorNames.some(matches)
      ),
    }))
    .filter((g) => g.classes.length > 0 || matches(g.name));
  const teachers = structure.teachers.filter(
    (p) => matches(p.name) || p.classNames.some(matches)
  );
  const supervisors = structure.supervisors.filter(
    (p) => matches(p.name) || p.classNames.some(matches)
  );
  const highTotal = structure.classes.reduce((s, c) => s + c.highRiskCount, 0);

  const riskTone = (pct: number | null) =>
    pct === null
      ? "bg-slate-50 text-slate-600 ring-slate-200"
      : pct >= 60
        ? "bg-rose-50 text-rose-700 ring-rose-200"
        : pct >= 35
          ? "bg-amber-50 text-amber-700 ring-amber-200"
          : "bg-teal-50 text-teal-700 ring-teal-100";

  const renderClass = (cls: StructureClass, index: number) => {
    const expanded = openClass === cls.id;
    const students = cls.studentIds
      .map((id) => studentById.get(id))
      .filter((s): s is CohortStudentItem => Boolean(s))
      .sort((a, b) => b.risk_percent - a.risk_percent);
    return (
      <article
        key={cls.id}
        className="editorial-card anim-rise scene-3d relative overflow-hidden p-5"
        style={{ animationDelay: `${Math.min(index, 8) * 55}ms` }}
      >
        <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-teal-500 via-navy-600 to-gold-400" />
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-teal-600 text-white shadow-card transition-transform duration-300 [transform:rotateX(10deg)_rotateY(-12deg)] hover:[transform:rotateX(0deg)_rotateY(0deg)_translateY(-3px)]"
          >
            <Users className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="font-display text-lg font-extrabold leading-snug">
              فصل {classLabelAr(cls.name)}
            </h4>
            <p className="text-sm font-bold text-[var(--text-secondary)]">{cls.gradeName}</p>
          </div>
          {cls.avgRiskPercent !== null && (
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-extrabold ring-1 ${riskTone(cls.avgRiskPercent)}`}
              title="متوسط خطورة طلاب الفصل"
            >
              خطورة <span className="ltr-num">{cls.avgRiskPercent}%</span>
            </span>
          )}
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-[var(--surface-elevated)] px-2 py-2.5">
            <dd className="font-display text-xl font-extrabold ltr-num">{cls.studentCount}</dd>
            <dt className="text-[13px] font-bold text-[var(--text-secondary)]">طالب</dt>
          </div>
          <div className="rounded-xl bg-rose-50 px-2 py-2.5 dark:bg-rose-600/10">
            <dd className="font-display text-xl font-extrabold text-rose-700 ltr-num dark:text-rose-300">
              {cls.highRiskCount}
            </dd>
            <dt className="text-[13px] font-bold text-[var(--text-secondary)]">خطورة عالية</dt>
          </div>
          <div className="rounded-xl bg-[var(--surface-elevated)] px-2 py-2.5">
            <dd className="font-display text-xl font-extrabold ltr-num">{cls.teacherNames.length}</dd>
            <dt className="text-[13px] font-bold text-[var(--text-secondary)]">معلم مرتبط</dt>
          </div>
        </dl>

        {(cls.teacherNames.length > 0 || cls.supervisorNames.length > 0) && (
          <ul className="mt-3 space-y-1.5 text-sm font-semibold text-[var(--text-secondary)]">
            {cls.teacherNames.map((name) => (
              <li key={`t-${name}`} className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 shrink-0 text-teal-600" aria-hidden />
                المعلم: <span className="font-extrabold text-[var(--text-primary)]">{name}</span>
              </li>
            ))}
            {cls.supervisorNames.map((name) => (
              <li key={`s-${name}`} className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                المشرف: <span className="font-extrabold text-[var(--text-primary)]">{name}</span>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={() => setOpenClass(expanded ? null : cls.id)}
          aria-expanded={expanded}
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 text-sm font-extrabold text-teal-700 transition hover:bg-teal-50 dark:hover:bg-teal-600/10"
        >
          {expanded ? "إخفاء الطلاب" : `عرض طلاب الفصل (${students.length})`}
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>

        {expanded &&
          (students.length === 0 ? (
            <p className="mt-3 rounded-xl bg-[var(--surface-elevated)] px-4 py-3 text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
              لا طلاب محمّلين لهذا الفصل في الدفعة الحالية بعد — حمّل بيانات الطلاب من
              الإدخال أو مزامنة الجداول لتظهر أسماؤهم هنا.
            </p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label={`طلاب فصل ${classLabelAr(cls.name)}`}>
              {students.map((st) => (
                <li key={st.student_id}>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(st)}
                    title={`فتح ملف ${studentName(st)}`}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-extrabold ring-1 transition hover:-translate-y-0.5 ${
                      isRiskLevel(st.risk_level, "High")
                        ? "bg-rose-50 text-rose-700 ring-rose-200"
                        : isRiskLevel(st.risk_level, "Medium")
                          ? "bg-amber-50 text-amber-800 ring-amber-200"
                          : "bg-teal-50 text-teal-700 ring-teal-100"
                    }`}
                  >
                    {isRiskLevel(st.risk_level, "High") && (
                      <AlertTriangle className="h-4 w-4" aria-hidden />
                    )}
                    {studentName(st)}
                    <span className="ltr-num">{Math.round(st.risk_percent)}%</span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
      </article>
    );
  };

  const renderPerson = (person: StructurePerson, index: number) => (
    <article
      key={person.id}
      className="editorial-card anim-rise scene-3d p-5"
      style={{ animationDelay: `${Math.min(index, 8) * 55}ms` }}
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-card transition-transform duration-300 [transform:rotateX(10deg)_rotateY(-12deg)] hover:[transform:rotateX(0deg)_rotateY(0deg)_translateY(-3px)] ${
            person.role === "teacher"
              ? "bg-gradient-to-br from-teal-600 to-navy-800"
              : "bg-gradient-to-br from-indigo-500 to-navy-900"
          }`}
        >
          {person.role === "teacher" ? (
            <GraduationCap className="h-7 w-7" />
          ) : (
            <ShieldCheck className="h-7 w-7" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="truncate font-display text-lg font-extrabold leading-snug">{person.name}</h4>
          <p className="text-sm font-bold text-[var(--text-secondary)]">
            {person.role === "teacher" ? "معلم" : "مشرف / مرشد"}
            {person.subject ? ` · ${person.subject}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[var(--surface-elevated)] px-3 py-1 text-sm font-extrabold">
          <span className="ltr-num">{person.studentCount}</span> طالب مرتبط
        </span>
        {person.classNames.map((name) => (
          <span
            key={name}
            className="rounded-full bg-teal-50 px-3 py-1 text-sm font-extrabold text-teal-700 ring-1 ring-teal-100"
          >
            فصل {classLabelAr(name)}
          </span>
        ))}
        {person.classNames.length === 0 && (
          <span className="text-sm font-semibold text-[var(--text-muted)]">
            لم تُربط به فصول بعد في البيانات الحالية
          </span>
        )}
      </div>
    </article>
  );

  const emptyBox = (title: string, text: string) => (
    <div className="editorial-card px-6 py-10 text-center">
      <span className="anim-float mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--surface-elevated)] text-[var(--text-muted)] [transform:rotateX(10deg)_rotateY(-12deg)]">
        <UserRound className="h-8 w-8" aria-hidden />
      </span>
      <h4 className="mt-4 font-display text-lg font-extrabold">{title}</h4>
      <p className="mx-auto mt-1 max-w-md text-base font-semibold leading-relaxed text-[var(--text-secondary)]">
        {text}
      </p>
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Hero */}
      <Reveal>
        <section
          ref={sceneRef}
          className="scene-3d relative overflow-hidden rounded-card bg-gradient-to-l from-navy-900 via-navy-800 to-teal-800 p-6 text-white shadow-lift sm:p-8"
          aria-label="ملخص هيكل المدرسة"
        >
          <span aria-hidden data-depth="0.4" className="anim-aurora pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-teal-400/25 blur-3xl" />
          <span aria-hidden data-depth="0.7" className="pointer-events-none absolute -bottom-20 right-16 h-44 w-44 rounded-full bg-gold-400/15 blur-3xl" />
          <div className="preserve-3d relative flex flex-wrap items-center gap-5">
            <span
              aria-hidden
              data-depth="1"
              className="anim-float flex h-20 w-20 shrink-0 items-center justify-center rounded-[22px] bg-white/12 ring-1 ring-white/25 [transform:rotateX(10deg)_rotateY(-14deg)]"
            >
              <Building2 className="h-10 w-10 text-gold-400" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-2xl font-extrabold sm:text-3xl">هيكل المدرسة</h2>
              <p className="mt-1 max-w-2xl text-base font-semibold leading-relaxed text-white/80">
                الصفوف والفصول والمعلمون والمشرفون في مكان واحد، وكل بطاقة مرتبطة
                بطلابها — افتح أي فصل لترى طلابه مرتّبين بالخطورة وادخل ملف أي طالب بنقرة.
              </p>
              <p className="mt-2 text-sm font-bold text-teal-100/90" role="status" aria-live="polite">
                {loading
                  ? "جارٍ تحميل هيكل المدرسة من الخادم…"
                  : structure.source === "server"
                    ? "الهيكل محمّل من الخادم ومُثرى ببيانات الطلاب الحالية."
                    : "الخادم لا يقدّم الهيكل بعد؛ المعروض مشتق من بيانات الطلاب المحمّلة (الفصول والصفوف والمعلمون المذكورون فيها)."}
              </p>
            </div>
            <button
              type="button"
              onClick={refresh}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-btn bg-white/12 px-4 text-base font-extrabold text-white ring-1 ring-white/25 transition hover:bg-white/20"
            >
              <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} aria-hidden />
              تحديث
            </button>
          </div>
          <dl className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "صف", value: structure.grades.length },
              { label: "فصل", value: structure.classes.length },
              { label: "طالب", value: structure.totalStudents },
              { label: "معلم", value: structure.teachers.length },
              { label: "مشرف", value: structure.supervisors.length },
              { label: "خطورة عالية", value: highTotal },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-white/8 px-4 py-3 ring-1 ring-white/15 backdrop-blur-sm">
                <dd className="font-display text-3xl font-extrabold">
                  <Counter value={stat.value} />
                </dd>
                <dt className="mt-0.5 text-sm font-bold text-white/75">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </section>
      </Reveal>

      {/* Search */}
      <Reveal delay={60}>
        <div className="editorial-card flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن صف أو فصل أو معلم أو مشرف…"
              aria-label="بحث في هيكل المدرسة"
              className="h-12 w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] pl-3 pr-11 text-base outline-none transition focus:border-teal-600"
            />
          </div>
          <p className="text-sm font-bold text-[var(--text-secondary)]">
            {grades.length} صف · {grades.reduce((s, g) => s + g.classes.length, 0)} فصل ·{" "}
            {teachers.length} معلم · {supervisors.length} مشرف
          </p>
        </div>
      </Reveal>

      {/* Grades -> classes */}
      <section aria-label="الصفوف والفصول" className="space-y-6">
        <h3 className="flex items-center gap-2.5 font-display text-xl font-extrabold">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
            <Layers className="h-5 w-5" aria-hidden />
          </span>
          الصفوف والفصول
        </h3>
        {grades.length === 0
          ? emptyBox(
              "لا صفوف أو فصول بعد",
              q
                ? "لا نتائج تطابق بحثك — جرّب كلمة أخرى أو امسح البحث."
                : "حمّل بيانات الطلاب من الإدخال أو مزامنة جداول البيانات، وسيُبنى هيكل الصفوف والفصول تلقائيًا من فصولهم."
            )
          : grades.map((grade) => (
              <div key={grade.id} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h4 className="font-display text-lg font-extrabold">{grade.name}</h4>
                  <span className="rounded-full bg-navy-900 px-3 py-1 text-[13px] font-extrabold text-white">
                    <span className="ltr-num">{grade.classes.length}</span> فصل
                  </span>
                  <span className="rounded-full bg-[var(--surface-elevated)] px-3 py-1 text-[13px] font-extrabold">
                    <span className="ltr-num">{grade.studentCount}</span> طالب
                  </span>
                  {grade.highRiskCount > 0 && (
                    <span className="rounded-full bg-rose-50 px-3 py-1 text-[13px] font-extrabold text-rose-700 ring-1 ring-rose-200">
                      <span className="ltr-num">{grade.highRiskCount}</span> خطورة عالية
                    </span>
                  )}
                </div>
                {grade.classes.length === 0 ? (
                  <p className="rounded-xl bg-[var(--surface-elevated)] px-4 py-3 text-sm font-semibold text-[var(--text-secondary)]">
                    لا فصول مسجلة لهذا الصف بعد.
                  </p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {grade.classes.map((cls, i) => renderClass(cls, i))}
                  </div>
                )}
              </div>
            ))}
      </section>

      {/* Teachers */}
      <section aria-label="المعلمون" className="space-y-4">
        <h3 className="flex items-center gap-2.5 font-display text-xl font-extrabold">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
            <GraduationCap className="h-5 w-5" aria-hidden />
          </span>
          المعلمون
        </h3>
        {teachers.length === 0 ? (
          emptyBox(
            "لا معلمون مرتبطون بعد",
            "عند ربط المعلمين بالفصول في بيانات الطلاب أو من الخادم ستظهر بطاقاتهم هنا مع فصولهم وطلابهم."
          )
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {teachers.map((p, i) => renderPerson(p, i))}
          </div>
        )}
      </section>

      {/* Supervisors */}
      <section aria-label="المشرفون" className="space-y-4">
        <h3 className="flex items-center gap-2.5 font-display text-xl font-extrabold">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
            <ShieldCheck className="h-5 w-5" aria-hidden />
          </span>
          المشرفون والمرشدون
        </h3>
        {supervisors.length === 0 ? (
          emptyBox(
            "لا مشرفون مرتبطون بعد",
            "عند ربط المشرفين أو المرشدين بالفصول في بيانات الطلاب أو من الخادم ستظهر بطاقاتهم هنا مع نطاق متابعتهم."
          )
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {supervisors.map((p, i) => renderPerson(p, i))}
          </div>
        )}
      </section>
    </div>
  );
}
