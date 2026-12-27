import { useEffect, useRef, useState } from "react";
import { GraduationCap, KeyRound, Mail, ShieldCheck, Timer } from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";

const RESEND_SECONDS = 60;

function isAuthNotConfigured(err: unknown): boolean {
  return (
    err instanceof APIClientError &&
    (err.status === 503 || err.errorCode.toLowerCase().includes("auth_not_configured"))
  );
}

/** Email one-time-code login. If the backend auth is not configured yet
 *  (503 auth_not_configured) we say so honestly and offer demo entry. */
export function LoginPage() {
  const { login, loginDemo } = useAuth();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const codeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = window.setTimeout(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [resendIn]);

  useEffect(() => {
    if (step === "code") codeInputRef.current?.focus();
  }, [step]);

  const handleFailure = (err: unknown, fallback: string) => {
    if (isAuthNotConfigured(err)) {
      setNotConfigured(true);
      setError(
        "تسجيل الدخول بالبريد غير مُفعَّل بعد على الخادم (لم تُضبط إعدادات المصادقة). يمكنك المتابعة بالوضع التجريبي حتى يتم التفعيل."
      );
      return;
    }
    if (err instanceof APIClientError && err.status === 0) {
      setNotConfigured(true);
      setError(`${err.messageAr} يمكنك المتابعة بالوضع التجريبي مؤقتًا.`);
      return;
    }
    setError(err instanceof APIClientError ? err.messageAr : fallback);
  };

  const requestCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("أدخل بريدًا إلكترونيًا صحيحًا.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiClient.requestAuthCode(cleanEmail);
      setEmail(cleanEmail);
      setStep("code");
      setCode("");
      setResendIn(RESEND_SECONDS);
      setNotice(`أرسلنا رمز تحقق من 6 أرقام إلى ${cleanEmail} — تحقق من البريد الوارد (وربما مجلد الرسائل غير المرغوبة).`);
    } catch (err) {
      handleFailure(err, "تعذر إرسال رمز التحقق. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async () => {
    if (!/^\d{6}$/.test(code)) {
      setError("أدخل رمز التحقق المكوّن من 6 أرقام.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiClient.verifyAuthCode(email, code);
      login(res.token, {
        email: res.email || email,
        role: res.role,
        name: res.name ?? null,
        student_id: res.student_id ?? null,
        class_name: res.class_name ?? null,
      });
      window.location.hash = res.role === "parent" ? "#/profile" : "#/dashboard";
    } catch (err) {
      handleFailure(err, "تعذر التحقق من الرمز. تأكد من الرمز وحاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  };

  const enterDemo = () => {
    loginDemo();
    window.location.hash = "#/dashboard";
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-navy-900 to-teal-600 text-white shadow-lift">
            <GraduationCap className="h-9 w-9" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-navy-900">مدارس الرياض</h1>
          <p className="mt-1 text-sm text-[#64748b]">
            نظام نجاح الطلاب والتدخل المبكر بالذكاء الاصطناعي
          </p>
        </div>

        <section className="editorial-card p-6">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-navy-900">
            <ShieldCheck className="h-5 w-5 text-teal-600" /> تسجيل الدخول
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[#64748b]">
            الدخول برمز تحقق يُرسل إلى بريدك المسجل لدى المدرسة — بدون كلمة مرور.
            يُحدَّد دورك (إدارة / معلم / مرشد / ولي أمر) تلقائيًا من بريدك.
          </p>

          {notice && (
            <div className="mt-4 rounded-btn border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-800">
              {notice}
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mt-4 rounded-btn border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-relaxed text-amber-900"
            >
              {error}
            </div>
          )}

          {step === "email" ? (
            <form
              className="mt-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void requestCode();
              }}
            >
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-[#172033]">
                  البريد الإلكتروني
                </span>
                <span className="relative block">
                  <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                  <input
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@school.edu.sa"
                    className="w-full rounded-btn border border-[#e5eaf1] bg-white py-3 pl-3 pr-10 text-left text-sm outline-none transition focus:border-teal-600"
                  />
                </span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="btn-primary w-full px-4 py-3 text-sm font-extrabold disabled:opacity-60"
              >
                {busy ? "جارٍ الإرسال…" : "إرسال رمز التحقق"}
              </button>
            </form>
          ) : (
            <form
              className="mt-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void verifyCode();
              }}
            >
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-[#172033]">
                  رمز التحقق (6 أرقام)
                </span>
                <span className="relative block">
                  <KeyRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                  <input
                    ref={codeInputRef}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    dir="ltr"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="------"
                    aria-label="رمز التحقق من 6 أرقام"
                    className="w-full rounded-btn border border-[#e5eaf1] bg-white py-3 pl-3 pr-10 text-center text-xl font-extrabold tracking-[0.5em] outline-none transition focus:border-teal-600 ltr-num"
                  />
                </span>
              </label>
              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className="btn-primary w-full px-4 py-3 text-sm font-extrabold disabled:opacity-60"
              >
                {busy ? "جارٍ التحقق…" : "تأكيد الدخول"}
              </button>
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  disabled={busy || resendIn > 0}
                  onClick={() => void requestCode()}
                  className="inline-flex items-center gap-1.5 font-bold text-teal-700 disabled:cursor-not-allowed disabled:text-[#94a3b8]"
                >
                  <Timer className="h-4 w-4" />
                  {resendIn > 0 ? (
                    <>
                      إعادة الإرسال بعد <span className="ltr-num">{resendIn}</span> ثانية
                    </>
                  ) : (
                    "إعادة إرسال الرمز"
                  )}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setStep("email");
                    setCode("");
                    setError(null);
                    setNotice(null);
                  }}
                  className="font-bold text-navy-900 hover:text-teal-700"
                >
                  تغيير البريد
                </button>
              </div>
            </form>
          )}

          {notConfigured && (
            <div className="mt-5 border-t border-dashed border-[#e5eaf1] pt-4">
              <button
                type="button"
                onClick={enterDemo}
                className="w-full rounded-btn border-2 border-teal-600 bg-white px-4 py-3 text-sm font-extrabold text-teal-700 hover:bg-teal-50"
              >
                دخول تجريبي
              </button>
              <p className="mt-2 text-center text-xs leading-relaxed text-[#64748b]">
                الوضع التجريبي للاستعراض فقط ولا يمنح أي صلاحيات إضافية على الخادم.
              </p>
            </div>
          )}
        </section>

        <p className="mt-4 text-center text-xs leading-relaxed text-[#64748b]">
          بيانات الطلاب محمية وفق نظام حماية البيانات الشخصية (PDPL) — مؤشر الخطورة
          مساند للقرار التربوي، والقرار النهائي للمرشد.
        </p>
      </div>
    </div>
  );
}
