import { useEffect, useRef, useState } from "react";
import { ArrowRight, KeyRound, Mail, ShieldCheck, Timer } from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { LogoLockup } from "../components/Logo";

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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0a1e3d] px-4 py-10 sm:px-6">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="anim-aurora absolute -top-32 right-[10%] h-96 w-96 rounded-full bg-teal-600/25 blur-[100px]" />
        <div className="absolute -bottom-40 left-[6%] h-96 w-96 rounded-full bg-ai-500/20 blur-[110px]" />
      </div>
      <div className="anim-rise relative grid w-full max-w-5xl overflow-hidden rounded-[28px] bg-[var(--surface-canvas)] shadow-lift lg:grid-cols-2">
        {/* Visual panel (desktop) */}
        <div className="relative hidden lg:block">
          <img
            src="/assets/hero-students.webp"
            sizes="50vw"
            width={1680}
            height={799}
            alt="طلاب يتابعون مؤشرات نجاحهم في حرم تعليمي حديث"
            className="absolute inset-0 h-full w-full object-cover object-[30%_center]"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-9 text-white">
            <p className="font-display text-3xl font-extrabold leading-[1.35]">سندٌ لكل طالب.. نحو النجاح</p>
            <p className="mt-3 max-w-md text-base leading-[1.85] text-white/85">
              إنذار مبكر من التعثر، وخطة تحسين موجّهة، وتقارير واضحة لكل دور.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <a
            href="#/"
            className="inline-flex min-h-[44px] items-center gap-2 text-base font-extrabold text-teal-700 hover:text-teal-600 dark:text-teal-200"
          >
            <ArrowRight className="h-5 w-5" aria-hidden />
            العودة إلى الصفحة الرئيسية
          </a>
          <div className="mb-7 mt-4 text-center lg:text-right">
            <h1 className="sr-only">سند — تسجيل الدخول</h1>
            <LogoLockup markClassName="h-16 w-16" nameClassName="text-4xl" />
            <p className="mt-3 text-base font-semibold leading-relaxed text-[var(--text-secondary)]">
              نظام نجاح الطلاب والإنذار المبكر بالذكاء الاصطناعي
            </p>
          </div>

        <section className="editorial-card p-6 sm:p-8">
          <h2 className="flex items-center gap-2.5 font-display text-2xl font-extrabold">
            <ShieldCheck className="h-7 w-7 text-teal-700 dark:text-teal-200" /> تسجيل الدخول
          </h2>
          <p className="mt-2 text-base leading-[1.85] text-[var(--text-secondary)]">
            الدخول برمز تحقق يُرسل إلى بريدك المسجل في نظام سند — بدون كلمة مرور.
            يُحدَّد دورك (إدارة / معلم / مرشد / ولي أمر) تلقائيًا من بريدك.
          </p>

          {notice && (
            <div className="mt-5 rounded-btn border border-teal-200 bg-teal-50 px-4 py-3.5 text-base font-bold leading-relaxed text-teal-900 dark:border-teal-600/30 dark:bg-teal-600/10 dark:text-teal-100">
              {notice}
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mt-5 rounded-btn border border-amber-200 bg-amber-50 px-4 py-3.5 text-base font-bold leading-relaxed text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
            >
              {error}
            </div>
          )}

          {step === "email" ? (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void requestCode();
              }}
            >
              <label className="block">
                <span className="mb-2 block text-base font-extrabold">
                  البريد الإلكتروني
                </span>
                <span className="relative block">
                  <Mail className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@sanad.edu"
                    className="h-[56px] w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] pl-3 pr-11 text-left text-base outline-none transition focus:border-teal-600"
                  />
                </span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="btn-primary w-full px-4 text-lg disabled:opacity-60"
              >
                {busy ? "جارٍ الإرسال…" : "إرسال رمز التحقق"}
              </button>
            </form>
          ) : (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void verifyCode();
              }}
            >
              <label className="block">
                <span className="mb-2 block text-base font-extrabold">
                  رمز التحقق (6 أرقام)
                </span>
                <span className="relative block">
                  <KeyRound className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]" />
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
                    className="h-[64px] w-full rounded-btn border border-[var(--border-hairline)] bg-[var(--surface-card)] pl-3 pr-11 text-center text-2xl font-extrabold tracking-[0.5em] outline-none transition focus:border-teal-600 ltr-num"
                  />
                </span>
              </label>
              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className="btn-primary w-full px-4 text-lg disabled:opacity-60"
              >
                {busy ? "جارٍ التحقق…" : "تأكيد الدخول"}
              </button>
              <div className="flex flex-wrap items-center justify-between gap-3 text-base">
                <button
                  type="button"
                  disabled={busy || resendIn > 0}
                  onClick={() => void requestCode()}
                  className="inline-flex min-h-[44px] items-center gap-2 font-extrabold text-teal-700 disabled:cursor-not-allowed disabled:text-[var(--text-muted)] dark:text-teal-200"
                >
                  <Timer className="h-5 w-5" />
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
                  className="min-h-[44px] font-extrabold hover:text-teal-700"
                >
                  تغيير البريد
                </button>
              </div>
            </form>
          )}

          {notConfigured && (
            <div className="mt-6 border-t border-dashed border-[var(--border-hairline)] pt-5">
              <button
                type="button"
                onClick={enterDemo}
                className="min-h-[52px] w-full rounded-btn border-2 border-teal-600 bg-[var(--surface-card)] px-4 text-base font-extrabold text-teal-700 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-600/10"
              >
                دخول تجريبي
              </button>
              <p className="mt-2.5 text-center text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
                الوضع التجريبي للاستعراض فقط ولا يمنح أي صلاحيات إضافية على الخادم.
              </p>
            </div>
          )}
        </section>

        <p className="mt-5 text-center text-sm font-semibold leading-relaxed text-[var(--text-secondary)]">
          بيانات الطلاب محمية وفق نظام حماية البيانات الشخصية — مؤشر الخطورة
          مساند للقرار التربوي، والقرار النهائي للمرشد.
        </p>
        </div>
      </div>
    </div>
  );
}
