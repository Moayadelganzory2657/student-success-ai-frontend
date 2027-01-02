import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_BASE_URL, getStoredAuthToken } from "./client";
import { studentClass } from "../components/widgets";
import type { CohortStudentItem, UserRole } from "../types/api";

/**
 * Notifications + school-structure data layer (new, self-contained so it
 * does not touch the shared api/client.ts while other work is in flight).
 *
 * Server contract assumed (tolerant reader — several shapes accepted):
 *   GET  /api/v1/notifications            -> {notifications:[...], unread_count}
 *                                            | {items:[...]} | [...]
 *   POST /api/v1/notifications/{id}/read  -> mark one read
 *   POST /api/v1/notifications/read-all   -> mark all read
 *   GET  /api/v1/structure                -> {grades:[{name, classes:[...]}],
 *                                             classes:[...], teachers:[...],
 *                                             supervisors:[...]}
 *   GET  /api/v1/students                 -> optional, used only to enrich
 *                                            the structure fallback
 * When an endpoint is missing/unreachable the UI degrades gracefully:
 * notifications fall back to alerts derived from the loaded cohort, and
 * structure is derived from the cohort (classes/grades/teachers found in
 * student payloads). Read state is always kept locally too, so mark-read
 * works even before the backend endpoints land.
 */

const API_KEY = (import.meta.env.VITE_API_KEY as string | undefined) || "";

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const headers = new Headers(init?.headers);
  if (API_KEY) headers.set("X-API-Key", API_KEY);
  const token = getStoredAuthToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init?.body) headers.set("Content-Type", "application/json");
  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  return text.trim() ? (JSON.parse(text) as unknown) : null;
}

type Raw = Record<string, unknown>;
const asObj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const pick = (o: Raw, ...keys: string[]): unknown => {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k];
  return undefined;
};
const pickStr = (o: Raw, ...keys: string[]): string => {
  const v = pick(o, ...keys);
  return typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
};
const pickNum = (o: Raw, ...keys: string[]): number | null => {
  const v = pick(o, ...keys);
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const pickBool = (o: Raw, ...keys: string[]): boolean | null => {
  const v = pick(o, ...keys);
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (["true", "1", "yes", "read"].includes(s)) return true;
    if (["false", "0", "no", "unread"].includes(s)) return false;
  }
  return null;
};
const rowsOf = (payload: unknown, ...keys: string[]): Raw[] => {
  if (Array.isArray(payload)) return payload.map(asObj);
  const o = asObj(payload);
  for (const k of [...keys, "items", "rows", "data", "results"]) {
    if (Array.isArray(o[k])) return (o[k] as unknown[]).map(asObj);
  }
  return [];
};

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export type NotificationKind =
  | "high_risk"
  | "decline"
  | "missing_data"
  | "report"
  | "task"
  | "automation"
  | "system"
  | "info";

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  createdAt: string | null;
  read: boolean;
  studentId: string | null;
  className: string | null;
  /** Roles allowed to see it; empty = every role (server already filtered). */
  roles: UserRole[];
  /** True when derived locally from the cohort instead of the server. */
  derived?: boolean;
}

const KIND_ALIASES: Record<string, NotificationKind> = {
  high: "high_risk",
  high_risk: "high_risk",
  risk: "high_risk",
  alert: "high_risk",
  decline: "decline",
  drop: "decline",
  trending_down: "decline",
  missing: "missing_data",
  missing_data: "missing_data",
  data_quality: "missing_data",
  report: "report",
  reports: "report",
  task: "task",
  followup: "task",
  follow_up: "task",
  automation: "automation",
  system: "system",
  info: "info",
};

function normalizeNotification(raw: Raw, index: number): NotificationItem | null {
  const title = pickStr(raw, "title", "title_ar", "subject", "heading", "message_ar");
  const body = pickStr(raw, "body", "body_ar", "message", "description", "desc", "text", "detail");
  if (!title && !body) return null;
  const kindRaw = pickStr(raw, "kind", "type", "category", "severity").toLowerCase().replace(/[\s-]+/g, "_");
  const readFlag =
    pickBool(raw, "read", "is_read", "seen", "is_seen") ??
    (pickStr(raw, "status").toLowerCase() === "read" ? true : null) ??
    (pick(raw, "read_at", "seen_at") ? true : null);
  const rolesRaw = pick(raw, "roles", "audience_roles", "visible_to_roles", "target_roles");
  const roles = (Array.isArray(rolesRaw) ? rolesRaw : [pickStr(raw, "role", "audience", "target_role")])
    .map((r) => String(r ?? "").trim().toLowerCase())
    .filter((r): r is UserRole => ["admin", "teacher", "counselor", "parent"].includes(r));
  return {
    id: pickStr(raw, "id", "_id", "notification_id") || `srv-${index}`,
    kind: KIND_ALIASES[kindRaw] ?? "info",
    title: title || body,
    body: title ? body : "",
    createdAt: pickStr(raw, "created_at", "time", "timestamp", "date", "sent_at") || null,
    read: readFlag ?? false,
    studentId: pickStr(raw, "student_id", "student") || null,
    className: pickStr(raw, "class_name", "class", "className") || null,
    roles,
  };
}

export interface NotificationViewer {
  role: UserRole;
  studentId?: string | null;
  className?: string | null;
  /** Stable per-user key for the local read-state store. */
  userKey: string;
}

/** Client-side role filter on top of whatever the server returned. */
export function visibleToViewer(item: NotificationItem, viewer: NotificationViewer): boolean {
  if (item.roles.length > 0 && !item.roles.includes(viewer.role)) return false;
  if (viewer.role === "parent" && item.studentId && viewer.studentId && item.studentId !== viewer.studentId)
    return false;
  if (
    viewer.role === "teacher" &&
    item.className &&
    viewer.className?.trim() &&
    item.className.trim() !== viewer.className.trim()
  )
    return false;
  return true;
}

const readStoreKey = (userKey: string) => `sanad_notif_read:${userKey || "anon"}`;

function loadLocalRead(userKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(readStoreKey(userKey));
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function saveLocalRead(userKey: string, ids: Set<string>) {
  try {
    localStorage.setItem(readStoreKey(userKey), JSON.stringify([...ids].slice(-500)));
  } catch {
    // storage unavailable — read state stays in memory for the session
  }
}

export interface UseNotifications {
  items: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  /** "server" when GET /api/v1/notifications answered, else "derived". */
  source: "server" | "derived";
  refresh: () => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
}

/**
 * Loads server notifications; until/unless that succeeds, shows the
 * caller-supplied derived fallback (cohort alerts). Read state merges
 * server flags with the local store so it never regresses.
 */
export function useNotifications(
  viewer: NotificationViewer,
  fallback: NotificationItem[]
): UseNotifications {
  const [serverItems, setServerItems] = useState<NotificationItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [localRead, setLocalRead] = useState<Set<string>>(() => loadLocalRead(viewer.userKey));
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    setLocalRead(loadLocalRead(viewer.userKey));
  }, [viewer.userKey]);

  const refresh = useCallback(() => {
    setLoading(true);
    request("/api/v1/notifications")
      .then((payload) => {
        if (!alive.current) return;
        const items = rowsOf(payload, "notifications")
          .map(normalizeNotification)
          .filter((n): n is NotificationItem => n !== null);
        // An empty-but-valid server answer is authoritative (no alerts).
        setServerItems(items);
      })
      .catch(() => {
        if (alive.current) setServerItems(null);
      })
      .finally(() => {
        if (alive.current) setLoading(false);
      });
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, viewer.userKey]);

  const items = useMemo(() => {
    const base = serverItems ?? fallback;
    return base
      .filter((n) => visibleToViewer(n, viewer))
      .map((n) => (localRead.has(n.id) && !n.read ? { ...n, read: true } : n))
      .sort((a, b) => {
        if (a.read !== b.read) return a.read ? 1 : -1;
        return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
      });
    // viewer fields are primitives; depend on them individually
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverItems, fallback, localRead, viewer.role, viewer.studentId, viewer.className]);

  const markRead = useCallback(
    (id: string) => {
      setLocalRead((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev).add(id);
        saveLocalRead(viewer.userKey, next);
        return next;
      });
      // Best-effort server sync; local state already applied.
      void request(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {
        method: "POST",
      }).catch(() => undefined);
    },
    [viewer.userKey]
  );

  const markAllRead = useCallback(() => {
    setLocalRead((prev) => {
      const next = new Set(prev);
      for (const n of items) next.add(n.id);
      saveLocalRead(viewer.userKey, next);
      return next;
    });
    void request("/api/v1/notifications/read-all", { method: "POST" }).catch(() => undefined);
  }, [items, viewer.userKey]);

  return {
    items,
    unreadCount: items.filter((n) => !n.read).length,
    loading,
    source: serverItems ? "server" : "derived",
    refresh,
    markRead,
    markAllRead,
  };
}

/* ------------------------------------------------------------------ */
/* School structure                                                    */
/* ------------------------------------------------------------------ */

export interface StructureClass {
  id: string;
  name: string;
  gradeName: string;
  studentIds: string[];
  studentCount: number;
  highRiskCount: number;
  avgRiskPercent: number | null;
  teacherNames: string[];
  supervisorNames: string[];
}

export interface StructureGrade {
  id: string;
  name: string;
  classes: StructureClass[];
  studentCount: number;
  highRiskCount: number;
}

export interface StructurePerson {
  id: string;
  name: string;
  role: "teacher" | "supervisor";
  classNames: string[];
  studentIds: string[];
  studentCount: number;
  subject: string | null;
}

export interface SchoolStructure {
  grades: StructureGrade[];
  classes: StructureClass[];
  teachers: StructurePerson[];
  supervisors: StructurePerson[];
  totalStudents: number;
  source: "server" | "derived";
}

function rawField(st: CohortStudentItem, ...keys: string[]): string {
  const raw = st.raw_payload ?? {};
  for (const k of keys) {
    const v = raw[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number") return String(v);
  }
  return "";
}

export const studentGradeName = (st: CohortStudentItem): string =>
  rawField(st, "الصف", "grade", "grade_level", "grade_name", "المرحلة", "stage") ||
  "صف غير مصنّف";

export const studentTeacherName = (st: CohortStudentItem): string =>
  rawField(st, "المعلم", "teacher", "teacher_name", "اسم المعلم", "المرشد");

export const studentSupervisorName = (st: CohortStudentItem): string =>
  rawField(st, "المشرف", "supervisor", "supervisor_name", "اسم المشرف");

const isHigh = (st: CohortStudentItem) =>
  String(st.risk_level).toLowerCase() === "high";

/** Derive grades/classes/teachers/supervisors from the loaded cohort. */
export function deriveStructure(cohort: CohortStudentItem[]): SchoolStructure {
  const classMap = new Map<string, { cls: StructureClass; riskSum: number; riskN: number }>();
  const people = new Map<string, StructurePerson>();

  const ensurePerson = (name: string, role: StructurePerson["role"]): StructurePerson => {
    const key = `${role}:${name}`;
    let p = people.get(key);
    if (!p) {
      p = { id: key, name, role, classNames: [], studentIds: [], studentCount: 0, subject: null };
      people.set(key, p);
    }
    return p;
  };

  for (const st of cohort) {
    const className = studentClass(st);
    const gradeName = studentGradeName(st);
    const key = `${gradeName}::${className}`;
    let entry = classMap.get(key);
    if (!entry) {
      entry = {
        cls: {
          id: key,
          name: className,
          gradeName,
          studentIds: [],
          studentCount: 0,
          highRiskCount: 0,
          avgRiskPercent: null,
          teacherNames: [],
          supervisorNames: [],
        },
        riskSum: 0,
        riskN: 0,
      };
      classMap.set(key, entry);
    }
    const { cls } = entry;
    if (!cls.studentIds.includes(st.student_id)) cls.studentIds.push(st.student_id);
    if (isHigh(st)) cls.highRiskCount += 1;
    if (Number.isFinite(st.risk_percent)) {
      entry.riskSum += st.risk_percent;
      entry.riskN += 1;
    }
    const teacher = studentTeacherName(st);
    if (teacher) {
      if (!cls.teacherNames.includes(teacher)) cls.teacherNames.push(teacher);
      const p = ensurePerson(teacher, "teacher");
      if (!p.classNames.includes(className)) p.classNames.push(className);
      if (!p.studentIds.includes(st.student_id)) p.studentIds.push(st.student_id);
    }
    const supervisor = studentSupervisorName(st);
    if (supervisor) {
      if (!cls.supervisorNames.includes(supervisor)) cls.supervisorNames.push(supervisor);
      const p = ensurePerson(supervisor, "supervisor");
      if (!p.classNames.includes(className)) p.classNames.push(className);
      if (!p.studentIds.includes(st.student_id)) p.studentIds.push(st.student_id);
    }
  }

  const classes = [...classMap.values()].map(({ cls, riskSum, riskN }) => ({
    ...cls,
    studentCount: cls.studentIds.length,
    avgRiskPercent: riskN ? Math.round((riskSum / riskN) * 10) / 10 : null,
  }));
  classes.sort((a, b) => a.gradeName.localeCompare(b.gradeName, "ar") || a.name.localeCompare(b.name, "ar"));

  const gradeMap = new Map<string, StructureGrade>();
  for (const cls of classes) {
    let g = gradeMap.get(cls.gradeName);
    if (!g) {
      g = { id: cls.gradeName, name: cls.gradeName, classes: [], studentCount: 0, highRiskCount: 0 };
      gradeMap.set(cls.gradeName, g);
    }
    g.classes.push(cls);
    g.studentCount += cls.studentCount;
    g.highRiskCount += cls.highRiskCount;
  }

  const allPeople = [...people.values()].map((p) => ({ ...p, studentCount: p.studentIds.length }));
  return {
    grades: [...gradeMap.values()],
    classes,
    teachers: allPeople.filter((p) => p.role === "teacher"),
    supervisors: allPeople.filter((p) => p.role === "supervisor"),
    totalStudents: new Set(cohort.map((s) => s.student_id)).size,
    source: "derived",
  };
}

function normalizePerson(raw: Raw, role: StructurePerson["role"], index: number): StructurePerson | null {
  const name = pickStr(raw, "name", "name_ar", "full_name", "teacher_name", "supervisor_name", "email");
  if (!name) return null;
  const classNames = [
    ...asArr(pick(raw, "classes", "class_names", "assigned_classes")).map((c) =>
      typeof c === "string" ? c : pickStr(asObj(c), "name", "class_name")
    ),
    pickStr(raw, "class_name", "class"),
  ].filter(Boolean);
  const studentIds = asArr(pick(raw, "student_ids", "students")).map((s) =>
    typeof s === "string" ? s : pickStr(asObj(s), "student_id", "id")
  ).filter(Boolean);
  return {
    id: pickStr(raw, "id", "_id", "user_id", "email") || `${role}-${index}`,
    name,
    role,
    classNames: [...new Set(classNames)],
    studentIds,
    studentCount: pickNum(raw, "student_count", "students_count", "count") ?? studentIds.length,
    subject: pickStr(raw, "subject", "subject_ar", "specialization") || null,
  };
}

/**
 * Normalize a GET /api/v1/structure payload, enriching class stats and
 * student links from the loaded cohort wherever names/ids match.
 */
export function normalizeStructure(
  payload: unknown,
  cohort: CohortStudentItem[]
): SchoolStructure | null {
  const root = asObj(pick(asObj(payload), "structure", "data") ?? payload);
  const derived = deriveStructure(cohort);
  const derivedByClass = new Map(derived.classes.map((c) => [c.name.trim(), c]));

  const classFromRaw = (raw: Raw, gradeName: string, index: number): StructureClass | null => {
    const name = pickStr(raw, "name", "class_name", "class", "label", "label_ar");
    if (!name) return null;
    const match = derivedByClass.get(name.trim());
    const studentIds = [
      ...asArr(pick(raw, "student_ids", "students")).map((s) =>
        typeof s === "string" ? s : pickStr(asObj(s), "student_id", "id")
      ).filter(Boolean),
      ...(match?.studentIds ?? []),
    ];
    const namesOf = (v: unknown): string[] =>
      asArr(v).map((p) => (typeof p === "string" ? p : pickStr(asObj(p), "name", "name_ar"))).filter(Boolean);
    return {
      id: pickStr(raw, "id", "_id") || `${gradeName}::${name}::${index}`,
      name,
      gradeName: pickStr(raw, "grade_name", "grade", "grade_level") || gradeName || match?.gradeName || "صف غير مصنّف",
      studentIds: [...new Set(studentIds)],
      studentCount:
        pickNum(raw, "student_count", "students_count", "count") ??
        new Set(studentIds).size,
      highRiskCount: pickNum(raw, "high_risk_count", "high_count") ?? match?.highRiskCount ?? 0,
      avgRiskPercent: pickNum(raw, "avg_risk_percent", "avg_risk") ?? match?.avgRiskPercent ?? null,
      teacherNames: [
        ...new Set([
          ...namesOf(pick(raw, "teachers", "teacher_names")),
          pickStr(raw, "teacher_name", "teacher"),
          ...(match?.teacherNames ?? []),
        ].filter(Boolean)),
      ],
      supervisorNames: [
        ...new Set([
          ...namesOf(pick(raw, "supervisors", "supervisor_names")),
          pickStr(raw, "supervisor_name", "supervisor"),
          ...(match?.supervisorNames ?? []),
        ].filter(Boolean)),
      ],
    };
  };

  const grades: StructureGrade[] = [];
  const flatClasses: StructureClass[] = [];
  for (const [gi, gRaw] of rowsOf(root, "grades", "grade_levels", "stages").entries()) {
    const gName = pickStr(gRaw, "name", "name_ar", "grade_name", "grade", "label") || `صف ${gi + 1}`;
    const gClasses = rowsOf(gRaw, "classes", "sections")
      .map((c, i) => classFromRaw(c, gName, i))
      .filter((c): c is StructureClass => c !== null);
    grades.push({
      id: pickStr(gRaw, "id", "_id") || gName,
      name: gName,
      classes: gClasses,
      studentCount:
        pickNum(gRaw, "student_count", "students_count") ??
        gClasses.reduce((sum, c) => sum + c.studentCount, 0),
      highRiskCount: gClasses.reduce((sum, c) => sum + c.highRiskCount, 0),
    });
    flatClasses.push(...gClasses);
  }
  for (const [i, cRaw] of rowsOf(root, "classes", "sections").entries()) {
    const cls = classFromRaw(cRaw, "", i);
    if (cls && !flatClasses.some((c) => c.name === cls.name && c.gradeName === cls.gradeName)) {
      flatClasses.push(cls);
    }
  }
  // Group any flat classes that arrived without a grade wrapper.
  if (grades.length === 0 && flatClasses.length > 0) {
    const byGrade = new Map<string, StructureClass[]>();
    for (const cls of flatClasses) {
      const list = byGrade.get(cls.gradeName) ?? [];
      list.push(cls);
      byGrade.set(cls.gradeName, list);
    }
    for (const [name, list] of byGrade) {
      grades.push({
        id: name,
        name,
        classes: list,
        studentCount: list.reduce((s, c) => s + c.studentCount, 0),
        highRiskCount: list.reduce((s, c) => s + c.highRiskCount, 0),
      });
    }
  }

  const teachers = rowsOf(root, "teachers", "staff")
    .map((r, i) => normalizePerson(r, "teacher", i))
    .filter((p): p is StructurePerson => p !== null);
  const supervisors = rowsOf(root, "supervisors", "counselors", "mentors")
    .map((r, i) => normalizePerson(r, "supervisor", i))
    .filter((p): p is StructurePerson => p !== null);

  if (grades.length === 0 && flatClasses.length === 0 && teachers.length === 0 && supervisors.length === 0) {
    return null;
  }
  // Fill people <-> class links from class cards when the payload omits them.
  const linkPeople = (people: StructurePerson[], names: (c: StructureClass) => string[]) => {
    for (const cls of flatClasses) {
      for (const name of names(cls)) {
        const p = people.find((x) => x.name === name);
        if (p && !p.classNames.includes(cls.name)) p.classNames.push(cls.name);
        if (p && p.studentIds.length === 0) p.studentIds = [...cls.studentIds];
        if (p && p.studentCount === 0) p.studentCount = cls.studentCount;
      }
    }
    return people;
  };

  return {
    grades,
    classes: flatClasses,
    teachers: linkPeople(teachers.length ? teachers : derived.teachers, (c) => c.teacherNames),
    supervisors: linkPeople(
      supervisors.length ? supervisors : derived.supervisors,
      (c) => c.supervisorNames
    ),
    totalStudents:
      pickNum(root, "total_students", "students_count") ??
      (derived.totalStudents || flatClasses.reduce((s, c) => s + c.studentCount, 0)),
    source: "server",
  };
}

export interface UseStructure {
  structure: SchoolStructure;
  loading: boolean;
  refresh: () => void;
}

/** GET /api/v1/structure with cohort-derived fallback (always renders). */
export function useStructure(cohort: CohortStudentItem[]): UseStructure {
  const [server, setServer] = useState<SchoolStructure | null>(null);
  const [loading, setLoading] = useState(true);
  const cohortRef = useRef(cohort);
  cohortRef.current = cohort;

  const refresh = useCallback(() => {
    setLoading(true);
    request("/api/v1/structure")
      .then((payload) => setServer(normalizeStructure(payload, cohortRef.current)))
      .catch(() => setServer(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const derived = useMemo(() => deriveStructure(cohort), [cohort]);
  // Re-enrich server structure when the cohort arrives after it.
  const structure = useMemo(() => {
    if (!server) return derived;
    if (cohort.length === 0) return server;
    const byClass = new Map(derived.classes.map((c) => [c.name.trim(), c]));
    const enrich = (cls: StructureClass): StructureClass => {
      const match = byClass.get(cls.name.trim());
      if (!match) return cls;
      return {
        ...cls,
        studentIds: [...new Set([...cls.studentIds, ...match.studentIds])],
        studentCount: Math.max(cls.studentCount, match.studentCount),
        highRiskCount: Math.max(cls.highRiskCount, match.highRiskCount),
        avgRiskPercent: cls.avgRiskPercent ?? match.avgRiskPercent,
      };
    };
    const classes = server.classes.map(enrich);
    return {
      ...server,
      classes,
      grades: server.grades.map((g) => ({ ...g, classes: g.classes.map(enrich) })),
      teachers: server.teachers.length ? server.teachers : derived.teachers,
      supervisors: server.supervisors.length ? server.supervisors : derived.supervisors,
      totalStudents: Math.max(server.totalStudents, derived.totalStudents),
    };
  }, [server, derived, cohort.length]);

  return { structure, loading, refresh };
}
