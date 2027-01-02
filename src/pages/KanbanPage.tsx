import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CloudOff,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import {
  loadTasks,
  localDateKey,
  saveTasks,
  STATUS,
  priorityColor,
  type SanadTask,
  type TaskStatus,
} from "../lib/tasks";
import type {
  BackendTask,
  BackendTaskPriority,
  CohortStudentItem,
} from "../types/api";

const PRIORITY_AR: Record<BackendTaskPriority, SanadTask["priority"]> = {
  high: "عالية",
  medium: "متوسطة",
  low: "منخفضة",
};
const PRIORITY_EN: Record<string, BackendTaskPriority> = {
  "عالية": "high",
  "متوسطة": "medium",
  "منخفضة": "low",
};
const ROLE_AR: Record<string, string> = {
  admin: "إدارة",
  counselor: "مرشد",
  teacher: "معلم",
  parent: "ولي أمر",
};

interface KanbanPageProps {
  canWrite: boolean;
  cohortStudents?: CohortStudentItem[];
  onOpenProfile?: (student: CohortStudentItem) => void;
}

/** Mirror backend tasks into the local store so the calendar (which reads
 *  the local store) shows the same due dates without a second fetch. */
function mirrorToLocal(tasks: BackendTask[]) {
  saveTasks(
    tasks.map((t) => ({
      id: t.id,
      title: t.title,
      student: t.student_id ?? "—",
      className: t.class_name ?? "الكل",
      ownerRole: (t.assignee_role && ROLE_AR[t.assignee_role]) || t.assignee || "مرشد",
      due: t.due_date ?? localDateKey(),
      priority: PRIORITY_AR[t.priority],
      status: t.status,
      kind: t.kind ?? "متابعة",
    }))
  );
}

function localToBackend(t: SanadTask): BackendTask {
  return {
    id: t.id,
    title: t.title,
    description: null,
    student_id: t.student === "—" ? null : t.student,
    assignee: null,
    assignee_role: t.ownerRole,
    class_name: t.className,
    priority: PRIORITY_EN[t.priority] ?? "medium",
    status: t.status,
    due_date: t.due,
    kind: t.kind,
    created_at: null,
    updated_at: null,
  };
}

export function KanbanPage({ canWrite, cohortStudents = [], onOpenProfile }: KanbanPageProps) {
  const [tasks, setTasks] = useState<BackendTask[]>([]);
  const [source, setSource] = useState<"loading" | "backend" | "local">("loading");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState("الكل");
  const [cls, setCls] = useState("الكل");
  const [query, setQuery] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);

  const [title, setTitle] = useState("");
  const [studentId, setStudentId] = useState("");
  const [assignee, setAssignee] = useState("");
  const [assigneeRole, setAssigneeRole] = useState("counselor");
  const [priority, setPriority] = useState<BackendTaskPriority>("medium");
  const [due, setDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return localDateKey(d);
  });
  const [kind, setKind] = useState("متابعة");

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const rows = await apiClient.listTasks();
      setTasks(rows);
      setSource("backend");
      setNotice(null);
      mirrorToLocal(rows);
    } catch (err) {
      const local = loadTasks().map(localToBackend);
      setTasks(local);
      setSource("local");
      setNotice(
        err instanceof APIClientError && err.status === 404
          ? "خدمة المهام غير مفعّلة على الخادم بعد — تعمل الآن على مهام هذا الجهاز، وستظهر في التقويم. أعد المحاولة بعد تفعيلها."
          : "تعذر الاتصال بخدمة المهام — تعمل الآن على مهام هذا الجهاز، وستظهر في التقويم."
      );
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const persistLocal = (next: BackendTask[]) => {
    saveTasks(next.map((t) => ({
      id: t.id, title: t.title, student: t.student_id ?? "—",
      className: t.class_name ?? "الكل",
      ownerRole: (t.assignee_role && ROLE_AR[t.assignee_role]) || t.assignee_role || t.assignee || "مرشد",
      due: t.due_date ?? localDateKey(), priority: PRIORITY_AR[t.priority],
      status: t.status, kind: t.kind ?? "متابعة",
    })));
  };

  const applyLocal = (next: BackendTask[]) => {
    setTasks(next);
    persistLocal(next);
  };

  const move = async (id: string, status: TaskStatus) => {
    const prev = tasks;
    const next = tasks.map((t) => (t.id === id ? { ...t, status } : t));
    setTasks(next);
    if (source === "local") {
      persistLocal(next);
      return;
    }
    try {
      const updated = await apiClient.updateTask(id, { status });
      const merged = updated ? next.map((t) => (t.id === id ? updated : t)) : next;
      setTasks(merged);
      mirrorToLocal(merged);
    } catch (err) {
      setTasks(prev);
      setNotice(err instanceof APIClientError ? err.messageAr : "تعذر تحديث حالة المهمة على الخادم.");
    }
  };

  const add = async () => {
    if (!title.trim() || busy) return;
    const student = cohortStudents.find((s) => s.student_id === studentId.trim());
    const className =
      (student?.raw_payload?.["الفصل"] as string | undefined) || null;
    const payload = {
      title: title.trim(),
      student_id: studentId.trim() || null,
      assignee: assignee.trim() || null,
      assignee_role: assigneeRole,
      class_name: className,
      priority,
      status: "new" as const,
      due_date: due || null,
      kind,
    };
    setBusy(true);
    try {
      if (source === "backend") {
        const created = await apiClient.createTask(payload);
        const row: BackendTask = created ?? {
          id: `tmp-${Date.now()}`, description: null, created_at: null, updated_at: null, ...payload,
        };
        const next = [row, ...tasks];
        setTasks(next);
        mirrorToLocal(next);
        if (!created) void load();
      } else {
        applyLocal([{
          id: `t${Date.now()}`, description: null, created_at: null, updated_at: null, ...payload,
        }, ...tasks]);
      }
      setTitle("");
      setStudentId("");
      setAssignee("");
    } catch (err) {
      setNotice(err instanceof APIClientError ? err.messageAr : "تعذر إضافة المهمة.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    const prev = tasks;
    const next = tasks.filter((t) => t.id !== id);
    setTasks(next);
    if (source === "local") {
      persistLocal(next);
      return;
    }
    try {
      await apiClient.deleteTask(id);
      mirrorToLocal(next);
    } catch (err) {
      setTasks(prev);
      setNotice(err instanceof APIClientError ? err.messageAr : "تعذر حذف المهمة.");
    }
  };

  const roleOf = (t: BackendTask) =>
    (t.assignee_role && ROLE_AR[t.assignee_role]) || t.assignee_role || t.assignee || "—";
  const classes = useMemo(
    () => ["الكل", ...Array.from(new Set(tasks.map((t) => t.class_name).filter(Boolean) as string[]))],
    [tasks]
  );
  const visible = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (role === "الكل" || roleOf(t) === role) &&
          (cls === "الكل" || t.class_name === cls) &&
          (!query.trim() ||
            t.title.includes(query.trim()) ||
            (t.student_id ?? "").includes(query.trim()) ||
            (t.assignee ?? "").includes(query.trim()))
      ),
    [tasks, role, cls, query]
  );
  const today = localDateKey();
  const overdueCount = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < today).length;
  const studentById = useMemo(
    () => new Map(cohortStudents.map((s) => [s.student_id, s])),
    [cohortStudents]
  );

  const sel =
    "min-h-[48px] rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 font-bold";
  const lbl = "mb-1 block text-[13px] font-extrabold text-[var(--text-secondary)]";

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">لوحة كانبان — التدخلات والمتابعات</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-extrabold ${source === "backend" ? "bg-[var(--tint-teal-bg)] text-[var(--tint-teal-text)]" : "bg-[var(--tint-gold-bg)] text-[var(--tint-gold-text)]"}`}>
            {source === "backend" ? (
              <><span aria-hidden className="sanad-live-dot h-2.5 w-2.5 rounded-full bg-teal-500 text-teal-500" /> متصلة بالخادم</>
            ) : source === "loading" ? "جارٍ التحميل…" : <><CloudOff className="h-4 w-4" aria-hidden /> وضع الجهاز</>}
          </span>
          <button type="button" onClick={() => void load()} disabled={busy}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 text-sm font-extrabold disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} aria-hidden /> تحديث
          </button>
        </div>
      </header>

      {notice && (
        <div role="alert" className="flex items-start gap-3 rounded-card border border-amber-200 bg-amber-50 p-4 text-base font-bold leading-relaxed text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <span>{notice}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
          <input aria-label="بحث في المهام" className={`${sel} w-full pr-10`} placeholder="ابحث بعنوان المهمة أو معرّف الطالب أو المسؤول…"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {overdueCount > 0 && (
          <span className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--tint-red-bg)] px-4 font-extrabold text-[var(--tint-red-text)]">
            <AlertTriangle className="h-5 w-5" aria-hidden /> {overdueCount} مهمة متأخرة
          </span>
        )}
      </div>

      {/* Secondary: filters + add-task, collapsed */}
      <details className="editorial-card overflow-hidden">
        <summary className="flex min-h-[52px] cursor-pointer items-center px-4 text-base font-extrabold">
          {canWrite ? "تصفية وإضافة مهمة" : "تصفية المهام"}
          {(role !== "الكل" || cls !== "الكل") && <span className="ms-2 rounded-full bg-[var(--tint-teal-bg)] px-2.5 py-0.5 text-[13px] text-[var(--tint-teal-text)]">تصفية مفعّلة</span>}
        </summary>
        <div className="space-y-4 px-4 pb-4">
          <div className="flex flex-wrap gap-3">
            <select aria-label="فلتر الدور" className={sel} value={role} onChange={(e) => setRole(e.target.value)}>
              {["الكل", "إدارة", "مرشد", "معلم"].map((r) => <option key={r}>{r}</option>)}
            </select>
            <select aria-label="فلتر الفصل" className={sel} value={cls} onChange={(e) => setCls(e.target.value)}>
              {classes.map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
      {canWrite && (
        <form
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
          onSubmit={(e) => { e.preventDefault(); void add(); }}
        >
          <div className="sm:col-span-2 xl:col-span-1">
            <label className={lbl} htmlFor="kanban-title">مهمة جديدة</label>
            <input id="kanban-title" className={`${sel} w-full`} placeholder="عنوان مهمة المتابعة…"
              value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className={lbl} htmlFor="kanban-student">الطالب (اختياري)</label>
            <input id="kanban-student" className={`${sel} w-full`} placeholder="معرّف الطالب"
              list="kanban-students" value={studentId} onChange={(e) => setStudentId(e.target.value)} />
            <datalist id="kanban-students">
              {cohortStudents.map((s) => <option key={`${s.student_id}-${s.subject}`} value={s.student_id} />)}
            </datalist>
          </div>
          <div>
            <label className={lbl} htmlFor="kanban-assignee">المسؤول</label>
            <input id="kanban-assignee" className={`${sel} w-full`} placeholder="الاسم أو البريد"
              value={assignee} onChange={(e) => setAssignee(e.target.value)} />
          </div>
          <div>
            <label className={lbl} htmlFor="kanban-role">دور المسؤول / النوع</label>
            <div className="flex gap-2">
              <select id="kanban-role" className={`${sel} min-w-0 flex-1`} value={assigneeRole} onChange={(e) => setAssigneeRole(e.target.value)}>
                <option value="counselor">مرشد</option>
                <option value="teacher">معلم</option>
                <option value="admin">إدارة</option>
              </select>
              <select aria-label="نوع المهمة" className={`${sel} min-w-0 flex-1`} value={kind} onChange={(e) => setKind(e.target.value)}>
                {["متابعة", "تدخل", "تواصل", "تقارير", "متابعة درجات"].map((k) => <option key={k}>{k}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={lbl} htmlFor="kanban-due">الأولوية والاستحقاق</label>
            <div className="flex gap-2">
              <select aria-label="الأولوية" className={`${sel} min-w-0 flex-1`} value={priority}
                onChange={(e) => setPriority(e.target.value as BackendTaskPriority)}>
                <option value="high">عالية</option>
                <option value="medium">متوسطة</option>
                <option value="low">منخفضة</option>
              </select>
              <input id="kanban-due" type="date" className={`${sel} min-w-0 flex-1`} value={due}
                onChange={(e) => setDue(e.target.value)} />
            </div>
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={busy || !title.trim()}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-btn bg-gradient-to-l from-navy-900 to-teal-600 px-5 font-extrabold text-white disabled:opacity-50 xl:w-auto">
              <Plus className="h-5 w-5" aria-hidden /> إضافة مهمة
            </button>
          </div>
        </form>
      )}
        </div>
      </details>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STATUS.map((col) => (
          <section
            key={col.id}
            aria-label={col.label}
            onDragOver={(e) => { e.preventDefault(); setDragOver(col.id); }}
            onDragLeave={() => setDragOver((c) => (c === col.id ? null : c))}
            onDrop={() => { if (dragId && canWrite) void move(dragId, col.id); setDragId(null); setDragOver(null); }}
            className={`min-h-[320px] rounded-[20px] border bg-[var(--surface-card)] p-4 transition ${dragOver === col.id ? "border-teal-500 shadow-glow" : "border-[var(--border-hairline)]"}`}
          >
            <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
              <span className="h-3 w-3 rounded-full" style={{ background: col.color }} />
              {col.label}
              <span className="rounded-full bg-[var(--tint-teal-bg)] px-2 text-sm">
                {visible.filter((t) => t.status === col.id).length}
              </span>
            </h2>
            <div className="space-y-3">
              {visible.filter((t) => t.status === col.id).map((t) => {
                const overdue = t.status !== "done" && t.due_date !== null && t.due_date < today;
                const student = t.student_id ? studentById.get(t.student_id) : undefined;
                return (
                  <article
                    key={t.id}
                    draggable={canWrite}
                    onDragStart={() => setDragId(t.id)}
                    onDragEnd={() => { setDragId(null); setDragOver(null); }}
                    className={`rounded-2xl border p-4 shadow-sm transition hover:shadow-lift ${canWrite ? "cursor-grab active:cursor-grabbing" : ""} ${overdue ? "border-rose-300 dark:border-rose-500/50" : "border-[var(--border-hairline)]"} ${dragId === t.id ? "opacity-50" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-extrabold leading-relaxed">{t.title}</p>
                      {canWrite && (
                        <button type="button" aria-label={`حذف مهمة: ${t.title}`} title="حذف المهمة"
                          onClick={() => void remove(t.id)}
                          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--tint-red-bg)] hover:text-[var(--tint-red-text)]">
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      )}
                    </div>
                    {t.description && (
                      <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{t.description}</p>
                    )}
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text-secondary)]">
                      <span>{t.kind ?? "متابعة"}</span>
                      {t.student_id && (
                        student && onOpenProfile ? (
                          <button type="button" onClick={() => onOpenProfile(student)}
                            className="inline-flex items-center gap-1 font-extrabold text-teal-700 underline-offset-2 hover:underline dark:text-teal-200"
                            title="فتح ملف الطالب">
                            <UserRound className="h-4 w-4" aria-hidden />
                            <span className="ltr-num">{t.student_id}</span>
                          </button>
                        ) : (
                          <span className="ltr-num font-bold" title="الطالب غير موجود في الدفعة الحالية">{t.student_id}</span>
                        )
                      )}
                      {t.class_name && <span>• {t.class_name}</span>}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-2 text-sm font-bold">
                      <span style={{ color: priorityColor(PRIORITY_AR[t.priority]) }}>
                        أولوية {PRIORITY_AR[t.priority]}
                      </span>
                      <span>المسؤول: {t.assignee || roleOf(t)}</span>
                      {t.due_date && (
                        <span className={`inline-flex items-center gap-1 ${overdue ? "text-[var(--tint-red-text)]" : ""}`}>
                          <CalendarDays className="h-4 w-4" aria-hidden />
                          <span className="ltr-num">{t.due_date}</span>
                          {overdue ? " (متأخرة)" : t.due_date === today ? " (اليوم)" : ""}
                        </span>
                      )}
                    </p>
                    {canWrite && (
                      <select aria-label="نقل المهمة" value={t.status}
                        onChange={(e) => void move(t.id, e.target.value as TaskStatus)}
                        className="mt-3 min-h-[44px] w-full rounded-btn border border-[var(--border-hairline)] bg-transparent px-2 font-bold">
                        {STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                    )}
                  </article>
                );
              })}
              {visible.filter((t) => t.status === col.id).length === 0 && (
                <p className="py-8 text-center text-[var(--text-secondary)]">
                  {source === "loading" ? "جارٍ التحميل…" : "لا مهام هنا — اسحب بطاقة إلى هذا العمود"}
                </p>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
