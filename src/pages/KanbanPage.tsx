import { useMemo, useState } from "react";
import { loadTasks, localDateKey, saveTasks, STATUS, priorityColor, type SanadTask, type TaskStatus } from "../lib/tasks";

export function KanbanPage({ canWrite }: { canWrite: boolean }) {
  const [tasks, setTasks] = useState<SanadTask[]>(loadTasks);
  const [role, setRole] = useState("الكل");
  const [cls, setCls] = useState("الكل");
  const [dragId, setDragId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const update = (next: SanadTask[]) => { setTasks(next); saveTasks(next); };
  const visible = useMemo(() => tasks.filter(t => (role === "الكل" || t.ownerRole === role) && (cls === "الكل" || t.className === cls)), [tasks, role, cls]);
  const move = (id: string, status: TaskStatus) => update(tasks.map(t => t.id === id ? { ...t, status } : t));
  const add = () => { if (!title.trim()) return; const d = new Date(); d.setDate(d.getDate() + 3);
    update([{ id: `t${Date.now()}`, title: title.trim(), student: "—", className: "الكل", ownerRole: "مرشد", due: localDateKey(d), priority: "متوسطة", status: "new", kind: "متابعة" }, ...tasks]); setTitle(""); };
  const sel = "min-h-[48px] rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 font-bold";
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-extrabold">لوحة كانبان — التدخلات والمتابعات</h1>
        <p className="mt-1 text-[var(--text-secondary)]">اسحب البطاقة بين الأعمدة لتحديث حالتها. المهام محفوظة على هذا الجهاز وتظهر في التقويم.</p>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label="فلتر الدور" className={sel} value={role} onChange={e => setRole(e.target.value)}>{["الكل","إدارة","مرشد","معلم"].map(r => <option key={r}>{r}</option>)}</select>
        <select aria-label="فلتر الفصل" className={sel} value={cls} onChange={e => setCls(e.target.value)}>{["الكل","أول ثانوي أ","أول ثانوي ب"].map(r => <option key={r}>{r}</option>)}</select>
        {canWrite && <>
          <input aria-label="مهمة جديدة" className={`${sel} min-w-[240px] flex-1`} placeholder="مهمة متابعة جديدة…" value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} />
          <button type="button" onClick={add} className="min-h-[48px] rounded-btn bg-gradient-to-l from-navy-900 to-teal-600 px-5 font-extrabold text-white">إضافة مهمة</button>
        </>}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STATUS.map(col => (
          <section key={col.id} aria-label={col.label}
            onDragOver={e => e.preventDefault()}
            onDrop={() => { if (dragId && canWrite) move(dragId, col.id); setDragId(null); }}
            className="min-h-[320px] rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-card)] p-4">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
              <span className="h-3 w-3 rounded-full" style={{ background: col.color }} />{col.label}
              <span className="rounded-full bg-[var(--tint-teal-bg)] px-2 text-sm">{visible.filter(t => t.status === col.id).length}</span>
            </h2>
            <div className="space-y-3">
              {visible.filter(t => t.status === col.id).map(t => (
                <article key={t.id} draggable={canWrite} onDragStart={() => setDragId(t.id)}
                  className="cursor-grab rounded-2xl border border-[var(--border-hairline)] p-4 shadow-sm active:cursor-grabbing">
                  <p className="font-extrabold leading-relaxed">{t.title}</p>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">{t.kind} • {t.student} • {t.className}</p>
                  <p className="mt-1 flex flex-wrap gap-2 text-sm font-bold">
                    <span style={{ color: priorityColor(t.priority) }}>أولوية {t.priority}</span>
                    <span>المسؤول: {t.ownerRole}</span>
                    <span>الاستحقاق: <span className="ltr-num">{t.due}</span></span>
                  </p>
                  {canWrite && <select aria-label="نقل المهمة" className="mt-3 min-h-[44px] w-full rounded-btn border border-[var(--border-hairline)] bg-transparent px-2 font-bold" value={t.status} onChange={e => move(t.id, e.target.value as TaskStatus)}>
                    {STATUS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>}
                </article>
              ))}
              {visible.filter(t => t.status === col.id).length === 0 && <p className="py-8 text-center text-[var(--text-secondary)]">لا مهام هنا</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
