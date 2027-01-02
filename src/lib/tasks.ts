export type TaskStatus = "new" | "doing" | "waiting" | "done";
export interface SanadTask { id: string; title: string; student: string; className: string; ownerRole: string; due: string; priority: "عالية" | "متوسطة" | "منخفضة"; status: TaskStatus; kind: string; }
export const STATUS: { id: TaskStatus; label: string; color: string }[] = [
  { id: "new", label: "جديدة", color: "#2867C7" },
  { id: "doing", label: "قيد التنفيذ", color: "#18A6A0" },
  { id: "waiting", label: "بانتظار", color: "#F3B544" },
  { id: "done", label: "مكتملة", color: "#16a34a" },
];
const KEY = "sanad-tasks-v1";
/** Local calendar date key (YYYY-MM-DD) — never UTC-shifted like toISOString. */
export function localDateKey(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const seed = (): SanadTask[] => {
  const d = (n: number) => { const t = new Date(); t.setDate(t.getDate() + n); return localDateKey(t); };
  return [
    { id: "t1", title: "متابعة طالب خطورة عالية — خطة تحسين 3 أسابيع", student: "STU-1001", className: "أول ثانوي أ", ownerRole: "مرشد", due: d(1), priority: "عالية", status: "new", kind: "تدخل" },
    { id: "t2", title: "مراجعة درجات الشهر والتحقق من القفزات", student: "STU-1002", className: "أول ثانوي أ", ownerRole: "معلم", due: d(2), priority: "عالية", status: "doing", kind: "متابعة درجات" },
    { id: "t3", title: "تواصل مع ولي أمر بشأن الغياب المتكرر", student: "STU-1003", className: "أول ثانوي ب", ownerRole: "مرشد", due: d(3), priority: "متوسطة", status: "waiting", kind: "تواصل" },
    { id: "t4", title: "إرسال تقارير الشهر ومراجعة سجل المزامنة", student: "—", className: "الكل", ownerRole: "إدارة", due: d(5), priority: "متوسطة", status: "new", kind: "تقارير" },
    { id: "t5", title: "جلسة دعم مذاكرة قبل الاختبار", student: "STU-1004", className: "أول ثانوي ب", ownerRole: "معلم", due: d(0), priority: "عالية", status: "doing", kind: "تدخل" },
    { id: "t6", title: "أرشفة خطط التحسين المكتملة", student: "—", className: "الكل", ownerRole: "إدارة", due: d(-1), priority: "منخفضة", status: "done", kind: "أرشفة" },
  ];
};
const TASK_STATUSES: TaskStatus[] = ["new", "doing", "waiting", "done"];
function isSanadTask(v: unknown): v is SanadTask {
  if (!v || typeof v !== "object") return false;
  const t = v as Record<string, unknown>;
  return ["id", "title", "student", "className", "ownerRole", "due", "priority", "kind"].every(
    (k) => typeof t[k] === "string"
  ) && TASK_STATUSES.includes(t.status as TaskStatus);
}
export function loadTasks(): SanadTask[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter(isSanadTask);
    }
  } catch { /* corrupted storage falls through to seed */ }
  const s = seed(); saveTasks(s); return s;
}
export function saveTasks(tasks: SanadTask[]) { try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch { /* ignore */ } }
export const priorityColor = (p: string) => p === "عالية" ? "#dc2626" : p === "متوسطة" ? "#d97706" : "#64748b";
