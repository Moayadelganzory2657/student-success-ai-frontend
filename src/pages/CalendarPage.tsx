import { useMemo, useState } from "react";
import { loadTasks, STATUS, priorityColor } from "../lib/tasks";

export function CalendarPage() {
  const tasks = useMemo(loadTasks, []);
  const now = new Date();
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState(now.toISOString().slice(0, 10));
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1).toISOString().slice(0, 10))];
  const monthName = cursor.toLocaleDateString("ar-EG", { month: "long", year: "numeric" });
  const dayTasks = tasks.filter(t => t.due === selected);
  const btn = "min-h-[48px] rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 font-extrabold";
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">تقويم المتابعات</h1>
          <p className="mt-1 text-[var(--text-secondary)]">مواعيد التدخلات والمتابعات من لوحة كانبان، مرتبة باليوم.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={btn} onClick={() => setCursor(new Date(year, month - 1, 1))}>الشهر السابق</button>
          <span className="min-w-[160px] text-center text-lg font-extrabold">{monthName}</span>
          <button type="button" className={btn} onClick={() => setCursor(new Date(year, month + 1, 1))}>الشهر التالي</button>
        </div>
      </header>
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <section className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-card)] p-4">
          <div className="mb-2 grid grid-cols-7 text-center font-extrabold text-[var(--text-secondary)]">
            {["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"].map(d => <span key={d} className="py-2">{d}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {cells.map((date, i) => date === null ? <span key={i} /> : (
              <button key={date} type="button" onClick={() => setSelected(date)} aria-pressed={selected === date}
                className={`min-h-[84px] rounded-2xl border p-2 text-start align-top transition ${selected === date ? "border-teal-600 bg-[var(--tint-teal-bg)]" : "border-[var(--border-hairline)]"}`}>
                <span className="ltr-num font-extrabold">{Number(date.slice(8))}</span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {tasks.filter(t => t.due === date).map(t => <span key={t.id} title={t.title} className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS.find(s => s.id === t.status)?.color }} />)}
                </span>
                {tasks.filter(t => t.due === date).length > 0 && <span className="mt-1 block text-[13px] font-bold">{tasks.filter(t => t.due === date).length} مهمة</span>}
              </button>
            ))}
          </div>
        </section>
        <aside className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-card)] p-5">
          <h2 className="text-xl font-extrabold">مهام <span className="ltr-num">{selected}</span></h2>
          <div className="mt-4 space-y-3">
            {dayTasks.map(t => (
              <article key={t.id} className="rounded-2xl border border-[var(--border-hairline)] p-4">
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
