import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  CheckCircle2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { apiClient, scopeForRole } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import {
  QualityEmpty,
  QualityError,
  QualityLoading,
  errorTextAr,
} from "../components/QualitySections";
import { classLabelAr } from "../lib/arabic";
import type { AdminUser, AdminUserScope, UserRole } from "../types/api";

/**
 * «إدارة المستخدمين والصلاحيات» (admin only) — who can sign in, with which
 * role, and over what scope. Scope is derived from the role, never picked
 * freely: إدارة/مرشد = الكل، معلم = فصل واحد، ولي أمر = طالب واحد.
 */

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: "admin", label: "إدارة" },
  { value: "counselor", label: "مرشد" },
  { value: "teacher", label: "معلم" },
  { value: "parent", label: "ولي أمر" },
];

const SCOPE_LABELS: Record<AdminUserScope, string> = {
  all: "الكل",
  class: "فصل واحد",
  student: "طالب واحد",
};

const roleLabel = (role: UserRole): string =>
  ROLE_OPTIONS.find((option) => option.value === role)?.label ?? "مستخدم";

const userKey = (user: AdminUser): string =>
  String(user.id ?? user.email);

const inputClass =
  "w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 disabled:opacity-60";
const labelClass = "block text-sm font-extrabold text-[var(--text-primary)]";

interface PendingRoleEdit {
  key: string;
  role: UserRole;
  class_name: string;
  student_id: string;
}

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(
    null
  );
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Add-user form
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formRole, setFormRole] = useState<UserRole>("teacher");
  const [formClass, setFormClass] = useState("");
  const [formStudent, setFormStudent] = useState("");
  const [creating, setCreating] = useState(false);

  // Per-row mutation state
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [pendingRoleEdit, setPendingRoleEdit] = useState<PendingRoleEdit | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const formScope = scopeForRole(formRole);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setUsers(await apiClient.listAdminUsers());
    } catch (err) {
      setLoadError(errorTextAr(err, "تعذر جلب قائمة المستخدمين من الخادم."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter !== "all" && user.role !== roleFilter) return false;
      if (statusFilter === "active" && !user.active) return false;
      if (statusFilter === "inactive" && user.active) return false;
      if (!needle) return true;
      const haystack = [
        user.name,
        user.email,
        roleLabel(user.role),
        SCOPE_LABELS[user.scope],
        user.class_name ?? "",
        classLabelAr(user.class_name),
        user.student_id ?? "",
        user.active ? "مفعّل" : "معطّل",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [users, query, roleFilter, statusFilter]);

  const activeCount = users.filter((user) => user.active).length;
  const isSelf = (user: AdminUser): boolean =>
    Boolean(
      currentUser?.email &&
        user.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()
    );

  const replaceUser = (key: string, next: AdminUser) =>
    setUsers((prev) => prev.map((user) => (userKey(user) === key ? next : user)));

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    const name = formName.trim();
    const email = formEmail.trim().toLowerCase();
    if (!name) {
      setNotice({ kind: "error", text: "أدخل اسم المستخدم أولًا." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNotice({ kind: "error", text: "أدخل بريدًا إلكترونيًا صحيحًا للمستخدم الجديد." });
      return;
    }
    if (formScope === "class" && !formClass.trim()) {
      setNotice({
        kind: "error",
        text: "المعلم مرتبط بفصل واحد: أدخل اسم الفصل أو رمزه قبل الإضافة.",
      });
      return;
    }
    if (formScope === "student" && !formStudent.trim()) {
      setNotice({
        kind: "error",
        text: "ولي الأمر مرتبط بطالب واحد: أدخل معرّف الطالب قبل الإضافة.",
      });
      return;
    }
    const payload = {
      name,
      email,
      role: formRole,
      scope: formScope,
      class_name: formScope === "class" ? formClass.trim() : null,
      student_id: formScope === "student" ? formStudent.trim() : null,
      active: true,
    };
    setCreating(true);
    setNotice(null);
    try {
      const created = await apiClient.createAdminUser(payload);
      setUsers((prev) => [...prev, created ?? { ...payload, id: null }]);
      setFormName("");
      setFormEmail("");
      setFormClass("");
      setFormStudent("");
      setNotice({
        kind: "success",
        text: `تمت إضافة «${name}» بدور ${roleLabel(formRole)} ونطاق ${SCOPE_LABELS[formScope]}، والحساب مفعَّل.`,
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: errorTextAr(err, "تعذرت إضافة المستخدم. حاول مرة أخرى."),
      });
    } finally {
      setCreating(false);
    }
  };

  /** Apply a role change (scope follows the role automatically). */
  const applyRoleChange = async (
    user: AdminUser,
    role: UserRole,
    className: string,
    studentId: string
  ) => {
    const key = userKey(user);
    const scope = scopeForRole(role);
    const payload = {
      role,
      scope,
      class_name: scope === "class" ? className.trim() || null : null,
      student_id: scope === "student" ? studentId.trim() || null : null,
    };
    setBusyKey(key);
    setNotice(null);
    try {
      const updated = await apiClient.updateAdminUser(user.id ?? user.email, payload);
      replaceUser(key, updated ?? { ...user, ...payload });
      setPendingRoleEdit(null);
      setNotice({
        kind: "success",
        text: `تم تغيير دور «${user.name || user.email}» إلى ${roleLabel(role)}، ونطاقه الآن ${SCOPE_LABELS[scope]}.`,
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: errorTextAr(err, "تعذر تغيير دور المستخدم. حاول مرة أخرى."),
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRoleSelect = (user: AdminUser, role: UserRole) => {
    if (role === user.role) return;
    const scope = scopeForRole(role);
    const needsClass = scope === "class" && !user.class_name?.trim();
    const needsStudent = scope === "student" && !user.student_id?.trim();
    if (needsClass || needsStudent) {
      // The new scope needs a class/student the user does not have yet:
      // collect it inline before sending anything.
      setPendingRoleEdit({
        key: userKey(user),
        role,
        class_name: user.class_name ?? "",
        student_id: user.student_id ?? "",
      });
      return;
    }
    void applyRoleChange(user, role, user.class_name ?? "", user.student_id ?? "");
  };

  const handleToggleActive = async (user: AdminUser) => {
    const key = userKey(user);
    const nextActive = !user.active;
    setBusyKey(key);
    setNotice(null);
    try {
      const updated = await apiClient.updateAdminUser(user.id ?? user.email, {
        active: nextActive,
      });
      replaceUser(key, updated ?? { ...user, active: nextActive });
      setNotice({
        kind: "success",
        text: nextActive
          ? `تم تفعيل حساب «${user.name || user.email}»؛ يمكنه الآن تسجيل الدخول.`
          : `تم تعطيل حساب «${user.name || user.email}»؛ لن يتمكن من تسجيل الدخول حتى يُفعَّل مجددًا.`,
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: errorTextAr(err, "تعذر تغيير حالة المستخدم. حاول مرة أخرى."),
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    setNotice(null);
    try {
      await apiClient.deleteAdminUser(target.id ?? target.email);
      setUsers((prev) => prev.filter((user) => userKey(user) !== userKey(target)));
      setDeleteTarget(null);
      setNotice({
        kind: "success",
        text: `تم حذف المستخدم «${target.name || target.email}» نهائيًا.`,
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: errorTextAr(err, "تعذر حذف المستخدم. حاول مرة أخرى."),
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="editorial-card overflow-hidden">
        <div className="bg-navy-900 px-5 py-5 text-white sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
            <Users className="h-6 w-6 text-gold-400" aria-hidden /> إدارة المستخدمين
            والصلاحيات
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-navy-100">
            من يستطيع تسجيل الدخول إلى سند، وبأي دور، وعلى أي نطاق: الإدارة والمرشد
            يريان الكل، والمعلم يرى فصلًا واحدًا، وولي الأمر يرى طالبًا واحدًا.
            النطاق يتبع الدور تلقائيًا، وهذه الصفحة لإدارة المدرسة فقط.
          </p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-gold-400">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            <span className="ltr-num">{users.length}</span> مستخدمًا ·{" "}
            <span className="ltr-num">{activeCount}</span> مفعَّلًا · المعروض الآن{" "}
            <span className="ltr-num">{visible.length}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3 px-5 py-4 sm:px-6">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only">ابحث في المستخدمين</span>
            <Search
              className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-[var(--text-muted)]"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم أو بريد أو فصل أو معرّف طالب…"
              className={`${inputClass} pe-3 ps-9`}
            />
          </label>
          <label className={labelClass}>
            الدور
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as "all" | UserRole)}
              aria-label="تصفية المستخدمين حسب الدور"
              className={`${inputClass} mt-1`}
            >
              <option value="all">كل الأدوار</option>
              {ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            الحالة
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "active" | "inactive")
              }
              aria-label="تصفية المستخدمين حسب الحالة"
              className={`${inputClass} mt-1`}
            >
              <option value="all">الكل</option>
              <option value="active">مفعَّل</option>
              <option value="inactive">معطَّل</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 py-2.5 text-xs font-extrabold text-[var(--text-primary)] hover:border-teal-600 hover:text-teal-700 disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> تحديث القائمة
          </button>
        </div>
      </section>

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm font-bold leading-relaxed ${
            notice.kind === "success"
              ? "border-teal-200 bg-teal-50 text-teal-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p className="flex-1">{notice.text}</p>
          <button
            type="button"
            aria-label="إغلاق التنبيه"
            onClick={() => setNotice(null)}
            className="shrink-0 rounded-full p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      <section className="editorial-card p-5 sm:p-6" aria-label="إضافة مستخدم جديد">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[var(--text-primary)]">
          <UserPlus className="h-5 w-5 text-teal-600" aria-hidden /> إضافة مستخدم جديد
        </h3>
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <label className={labelClass}>
            الاسم
            <input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="اسم المستخدم"
              autoComplete="name"
              className={`${inputClass} mt-1`}
            />
          </label>
          <label className={labelClass}>
            البريد الإلكتروني
            <input
              type="email"
              dir="ltr"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="name@school.edu"
              autoComplete="email"
              className={`${inputClass} mt-1 text-left`}
            />
          </label>
          <label className={labelClass}>
            الدور
            <select
              value={formRole}
              onChange={(e) => setFormRole(e.target.value as UserRole)}
              aria-label="دور المستخدم الجديد"
              className={`${inputClass} mt-1`}
            >
              {ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <div className={labelClass}>
            نطاق الوصول (تلقائي)
            <p className="mt-1 flex min-h-[42px] items-center">
              <span className="rounded-full bg-navy-50 px-3 py-1 text-[13px] font-extrabold text-navy-800 ring-1 ring-navy-100">
                {SCOPE_LABELS[formScope]}
              </span>
            </p>
          </div>
          {formScope === "class" && (
            <label className={labelClass}>
              الفصل
              <input
                value={formClass}
                onChange={(e) => setFormClass(e.target.value)}
                placeholder="اسم الفصل أو رمزه كما هو مسجل"
                className={`${inputClass} mt-1`}
              />
            </label>
          )}
          {formScope === "student" && (
            <label className={labelClass}>
              معرّف الطالب
              <input
                value={formStudent}
                onChange={(e) => setFormStudent(e.target.value)}
                placeholder="معرّف الطالب المرتبط بولي الأمر"
                className={`${inputClass} mt-1`}
              />
            </label>
          )}
          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-btn bg-gradient-to-l from-navy-900 to-teal-600 px-5 py-2.5 text-sm font-extrabold text-white hover:brightness-110 disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" aria-hidden />
              {creating ? "جارٍ الإضافة…" : "إضافة المستخدم"}
            </button>
          </div>
        </form>
        <p className="mt-3 text-[13px] font-semibold leading-relaxed text-[var(--text-secondary)]">
          يسجّل المستخدم الجديد الدخول ببريده الإلكتروني ورمز تحقق يصله عليه؛ لا توجد
          كلمة مرور تُنشأ هنا.
        </p>
      </section>

      <section className="editorial-card p-5" aria-label="قائمة المستخدمين">
        {loading ? (
          <QualityLoading label="جارٍ جلب قائمة المستخدمين…" />
        ) : loadError ? (
          <QualityError message={loadError} onRetry={() => void load()} />
        ) : users.length === 0 ? (
          <QualityEmpty
            title="لا يوجد مستخدمون بعد"
            hint="أضف أول مستخدم من نموذج الإضافة أعلاه، وسيظهر هنا فور إنشائه."
          />
        ) : visible.length === 0 ? (
          <QualityEmpty
            title="لا مستخدمين مطابقين للتصفية"
            hint="جرّب كلمة بحث أخرى، أو أعد الدور والحالة إلى «الكل»."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead>
                <tr className="text-right text-[13px] font-bold text-[var(--text-secondary)]">
                  <th className="pb-2 font-bold">الاسم</th>
                  <th className="pb-2 font-bold">البريد الإلكتروني</th>
                  <th className="pb-2 font-bold">الدور</th>
                  <th className="pb-2 font-bold">النطاق</th>
                  <th className="pb-2 font-bold">الفصل</th>
                  <th className="pb-2 font-bold">الطالب</th>
                  <th className="pb-2 font-bold">الحالة</th>
                  <th className="pb-2 font-bold">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => {
                  const key = userKey(user);
                  const busy = busyKey === key;
                  const self = isSelf(user);
                  const pending =
                    pendingRoleEdit?.key === key ? pendingRoleEdit : null;
                  return (
                    <Fragment key={key}>
                      <tr className="border-t border-[var(--border-hairline)] align-middle">
                        <td className="py-2.5 font-extrabold text-[var(--text-primary)]">
                          <span dir="auto">{user.name || "—"}</span>
                          {self && (
                            <span className="ms-2 rounded-full bg-gold-400 px-2 py-0.5 text-[12px] font-extrabold text-navy-950">
                              حسابك الحالي
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 font-semibold text-[var(--text-secondary)]">
                          <span dir="ltr" className="break-all">
                            {user.email || "—"}
                          </span>
                        </td>
                        <td className="py-2.5">
                          <select
                            value={pending ? pending.role : user.role}
                            disabled={busy || self}
                            onChange={(e) =>
                              handleRoleSelect(user, e.target.value as UserRole)
                            }
                            aria-label={`دور ${user.name || user.email}`}
                            title={
                              self
                                ? "لا يمكنك تغيير دور حسابك الحالي"
                                : "تغيير الدور — يتبعه النطاق تلقائيًا"
                            }
                            className="rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2.5 py-2 text-sm font-extrabold text-[var(--text-primary)] outline-none focus:border-teal-600 disabled:opacity-60"
                          >
                            {ROLE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5">
                          <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-[13px] font-extrabold text-navy-800 ring-1 ring-navy-100">
                            {SCOPE_LABELS[user.scope]}
                          </span>
                        </td>
                        <td className="py-2.5 font-semibold text-[var(--text-secondary)]">
                          {user.class_name ? (
                            <span dir="auto">{classLabelAr(user.class_name)}</span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-2.5 font-semibold text-[var(--text-secondary)]">
                          {user.student_id ? (
                            <span dir="ltr" className="ltr-num">
                              {user.student_id}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={user.active}
                            aria-label={`${user.active ? "تعطيل" : "تفعيل"} حساب ${user.name || user.email}`}
                            title={
                              self
                                ? "لا يمكنك تعطيل حسابك الحالي"
                                : user.active
                                  ? "الحساب مفعَّل — اضغط للتعطيل"
                                  : "الحساب معطَّل — اضغط للتفعيل"
                            }
                            disabled={busy || self}
                            onClick={() => void handleToggleActive(user)}
                            className="inline-flex items-center gap-2 disabled:opacity-60"
                          >
                            <span
                              aria-hidden
                              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                                user.active ? "bg-teal-600" : "bg-[#cbd5e1]"
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                                  user.active ? "start-0.5" : "start-[22px]"
                                }`}
                              />
                            </span>
                            <span
                              className={`text-[13px] font-extrabold ${
                                user.active ? "text-teal-700" : "text-[var(--text-secondary)]"
                              }`}
                            >
                              {busy ? "جارٍ الحفظ…" : user.active ? "مفعَّل" : "معطَّل"}
                            </span>
                          </button>
                        </td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            disabled={busy || self}
                            onClick={() => setDeleteTarget(user)}
                            aria-label={`حذف ${user.name || user.email}`}
                            title={
                              self ? "لا يمكنك حذف حسابك الحالي" : "حذف المستخدم نهائيًا"
                            }
                            className="inline-flex items-center gap-1.5 rounded-btn border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden /> حذف
                          </button>
                        </td>
                      </tr>
                      {pending && (
                        <tr className="border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
                          <td colSpan={8} className="px-3 py-3">
                            <div className="flex flex-wrap items-end gap-3">
                              <p className="w-full text-sm font-bold text-[var(--text-primary)]">
                                دور «{roleLabel(pending.role)}» نطاقه{" "}
                                {SCOPE_LABELS[scopeForRole(pending.role)]} — حدّد{" "}
                                {scopeForRole(pending.role) === "class"
                                  ? "الفصل"
                                  : "معرّف الطالب"}{" "}
                                لإتمام التغيير:
                              </p>
                              <label className={`${labelClass} min-w-56 flex-1`}>
                                {scopeForRole(pending.role) === "class"
                                  ? "الفصل"
                                  : "معرّف الطالب"}
                                <input
                                  value={
                                    scopeForRole(pending.role) === "class"
                                      ? pending.class_name
                                      : pending.student_id
                                  }
                                  onChange={(e) =>
                                    setPendingRoleEdit({
                                      ...pending,
                                      ...(scopeForRole(pending.role) === "class"
                                        ? { class_name: e.target.value }
                                        : { student_id: e.target.value }),
                                    })
                                  }
                                  placeholder={
                                    scopeForRole(pending.role) === "class"
                                      ? "اسم الفصل أو رمزه كما هو مسجل"
                                      : "معرّف الطالب المرتبط بولي الأمر"
                                  }
                                  className={`${inputClass} mt-1`}
                                />
                              </label>
                              <button
                                type="button"
                                disabled={
                                  busy ||
                                  (scopeForRole(pending.role) === "class"
                                    ? !pending.class_name.trim()
                                    : !pending.student_id.trim())
                                }
                                onClick={() =>
                                  void applyRoleChange(
                                    user,
                                    pending.role,
                                    pending.class_name,
                                    pending.student_id
                                  )
                                }
                                className="inline-flex min-h-[42px] items-center rounded-btn bg-gradient-to-l from-navy-900 to-teal-600 px-5 py-2.5 text-sm font-extrabold text-white hover:brightness-110 disabled:opacity-60"
                              >
                                {busy ? "جارٍ الحفظ…" : "حفظ تغيير الدور"}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setPendingRoleEdit(null)}
                                className="inline-flex min-h-[42px] items-center rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-5 py-2.5 text-sm font-extrabold text-[var(--text-primary)] disabled:opacity-60"
                              >
                                إلغاء
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[1px]"
          role="presentation"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            aria-describedby="delete-user-desc"
            className="w-full max-w-md rounded-3xl bg-[var(--surface-card)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="delete-user-title"
              className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]"
            >
              <Trash2 className="h-5 w-5 text-rose-600" aria-hidden /> حذف المستخدم
              نهائيًا؟
            </h3>
            <p
              id="delete-user-desc"
              className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]"
            >
              سيُحذف حساب «{deleteTarget.name || deleteTarget.email}» (
              <span dir="ltr">{deleteTarget.email}</span>) بدور{" "}
              {roleLabel(deleteTarget.role)}، ولن يتمكن من تسجيل الدخول بعدها. هذا
              الإجراء لا يمكن التراجع عنه؛ إن أردت إيقافه مؤقتًا فقط، عطّل الحساب
              بدلًا من حذفه.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-btn bg-rose-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? "جارٍ الحذف…" : "نعم، احذف نهائيًا"}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] px-5 py-2.5 text-sm font-extrabold text-[var(--text-primary)] disabled:opacity-60"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
