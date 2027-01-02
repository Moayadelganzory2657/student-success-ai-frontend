import { useMemo, useState } from "react";
import { loadTasks, localDateKey, STATUS, priorityColor } from "../lib/tasks";

export function CalendarPage({ onNavigateTab }: { onNavigateTab?: (tab: "kanban") => void } = {}) {
  const tasks = useMemo(loadTasks, []);
  const now = new Date();
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState(localDateKey(now));
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: days }, (_, i) => localDateKey(new Date(year, month, i + 1)))];
  const monthName = cursor.toLocaleDateString("ar-EG", { month: "long", year: "numeric" });
  const dayTasks = tasks.filter(t => t.due === selected);
  const btn = "min-h-[48px] shrink-0 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-sm font-extrabold sm:px-4 sm:text-base";
  return (
    <div className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">تقويم المتابعات</h1>
          <p className="mt-1 text-[var(--text-secondary)]">مواعيد التدخلات والمتابعات من لوحة كانبان، مرتبة باليوم.</p>
          {onNavigateTab && <button type="button" onClick={() => onNavigateTab("kanban")} className="mt-2 inline-flex min-h-[44px] items-center rounded-btn bg-[var(--tint-teal-bg)] px-4 text-sm font-extrabold text-[var(--tint-teal-text)]">فتح لوحة كانبان لإدارة المهام</button>}
        </div>
        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
          <button type="button" className={btn} onClick={() => setCursor(new Date(year, month - 1, 1))}>الشهر السابق</button>
          <span className="min-w-0 flex-1 truncate text-center text-base font-extrabold sm:min-w-[160px] sm:flex-none sm:text-lg">{monthName}</span>
          <button type="button" className={btn} onClick={() => setCursor(new Date(year, month + 1, 1))}>الشهر التالي</button>
        </div>
      </header>
      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="min-w-0 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-card)] p-2 sm:p-4">
          <div className="mb-2 grid grid-cols-7 text-center text-[13px] font-extrabold text-[var(--text-secondary)] sm:text-base">
            {["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"].map(d => <span key={d} className="min-w-0 truncate px-0.5 py-2">{d}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {cells.map((date, i) => date === null ? <span key={i} /> : (
              <button key={date} type="button" onClick={() => setSelected(date)} aria-pressed={selected === date}
                className={`min-h-[64px] min-w-0 rounded-xl border p-1 text-start align-top transition sm:min-h-[84px] sm:rounded-2xl sm:p-2 ${selected === date ? "border-teal-600 bg-[var(--tint-teal-bg)]" : "border-[var(--border-hairline)]"}`}>
                <span className="ltr-num font-extrabold">{Number(date.slice(8))}</span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {tasks.filter(t => t.due === date).map(t => <span key={t.id} title={t.title} className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS.find(s => s.id === t.status)?.color }} />)}
                </span>
                {tasks.filter(t => t.due === date).length > 0 && <span className="mt-1 hidden text-[13px] font-bold sm:block">{tasks.filter(t => t.due === date).length} مهمة</span>}
              </button>
            ))}
          </div>
        </section>
        <aside className="min-w-0 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-card)] p-5">
          <h2 className="text-xl font-extrabold">مهام <span className="ltr-num">{selected}</span></h2>
          <div className="mt-4 space-y-3">
            {dayTasks.map(t => (
              <article key={t.id} onClick={() => onNavigateTab?.("kanban")} title={onNavigateTab ? "فتح في لوحة كانبان" : undefined} className={`rounded-2xl border border-[var(--border-hairline)] p-4 ${onNavigateTab ? "cursor-pointer transition hover:border-teal-500" : ""}`}>
                <p className="font-extrabold leading-relaxed">{t.title}</p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{t.kind} • {t.student} • {t.className} • المسؤول: {t.ownerRole}</p>
                <p className="mt-1 text-sm font-bold"><span style={{ color: priorityColor(t.priority) }}>أولوية {t.priority}</span> • {STATUS.find(s => s.id === t.status)?.label}</p>
              </article>
            ))}
            {dayTasks.length === 0 && <p className="py-6 text-center text-[var(--text-secondary)]">لا مهام في هذا اليوم</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
