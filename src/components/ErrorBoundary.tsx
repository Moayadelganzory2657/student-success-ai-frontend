import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Last-resort guard: a render crash shows an Arabic recovery screen
 *  instead of a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Sanad UI error:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[var(--surface-canvas)] px-4 text-[var(--text-primary)]"
      >
        <div className="w-full max-w-md rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-card)] p-8 text-center shadow-lift">
          <h1 className="text-2xl font-extrabold">حدث خطأ غير متوقع</h1>
          <p className="mt-3 leading-relaxed text-[var(--text-secondary)]">
            تعذّر عرض هذه الصفحة. أعد التحميل للمتابعة، وإن تكرر الخطأ تواصل مع
            إدارة المدرسة.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary mt-6 w-full px-6"
          >
            إعادة تحميل الصفحة
          </button>
        </div>
      </main>
    );
  }
}
