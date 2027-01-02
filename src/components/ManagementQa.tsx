import { useState } from "react";
import { MessageCircleQuestion, SendHorizonal } from "lucide-react";
import { APIClientError, apiClient } from "../api/client";
import { StatusPill } from "./widgets";
import type { AskResponse } from "../types/api";
import { localizeDataForDisplay } from "../lib/arabic";

const SUGGESTED_QUESTIONS = [
  "كم عدد الطلاب بخطورة عالية هذا الشهر؟",
  "ما الفصل الأعلى خطورة ولماذا؟",
  "من هم الطلاب الأكثر تراجعًا بين الفترتين؟",
  "ما أهم أسباب الخطورة في الدفعة الحالية؟",
  "ما الإجراءات العاجلة الموصى بها هذا الأسبوع؟",
];

interface QaTurn {
  question: string;
  response?: AskResponse;
  error?: string;
}

/** Management Q&A chat box backed by POST /reports/ask. */
export function ManagementQa() {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<QaTurn[]>([]);
  const [busy, setBusy] = useState(false);

  const ask = async (raw: string) => {
    const clean = raw.trim();
    if (!clean || busy) return;
    setBusy(true);
    setQuestion("");
    try {
      const response = await apiClient.askQuestion(clean);
      setTurns((prev) => [{ question: clean, response }, ...prev]);
    } catch (err) {
      setTurns((prev) => [
        {
          question: clean,
          error:
            err instanceof APIClientError
              ? err.messageAr
              : "تعذر الحصول على إجابة من الخادم. حاول مرة أخرى.",
        },
        ...prev,
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="editorial-card overflow-hidden">
      <div className="bg-gradient-to-l from-navy-900 via-navy-800 to-ai-600 px-5 py-4 text-white">
        <h3 className="flex items-center gap-2 text-base font-extrabold">
          <MessageCircleQuestion className="h-5 w-5" /> اسأل الإدارة الذكية
        </h3>
        <p className="mt-0.5 text-xs text-slate-200">
          أسئلة مباشرة عن الدفعة الحالية — تُبنى الإجابة على إحصاءات مجهولة بلا أسماء.
        </p>
      </div>

      <div className="p-5">
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={busy}
              onClick={() => void ask(q)}
              className="rounded-full bg-[#eef0fe] px-3 py-1.5 text-xs font-bold text-indigo-900 ring-1 ring-indigo-200 transition hover:bg-indigo-100 disabled:opacity-60"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="اكتب سؤالك عن الطلاب أو الفصول أو الخطورة…"
            aria-label="سؤال للإدارة الذكية"
            className="min-w-0 flex-1 rounded-btn border border-[#e5eaf1] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-ai-500"
          />
          <button
            type="submit"
            disabled={busy || !question.trim()}
            className="btn-ai shrink-0 px-4 py-2.5 text-sm font-extrabold disabled:opacity-60"
          >
            <SendHorizonal className="ml-1 inline h-4 w-4 -scale-x-100" />
            {busy ? "جارٍ التفكير…" : "اسأل"}
          </button>
        </form>

        {turns.length > 0 && (
          <div className="mt-5 space-y-4">
            {turns.map((turn, i) => (
              <div key={`${turn.question}-${i}`} className="space-y-2">
                <p className="rounded-2xl rounded-bl-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white">
                  {turn.question}
                </p>
                {turn.error ? (
                  <p className="rounded-2xl rounded-br-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
                    {turn.error}
                  </p>
                ) : turn.response ? (
                  <div className="rounded-2xl rounded-br-md bg-[#f5f7fb] px-4 py-3 ring-1 ring-[#e5eaf1]">
                    <div className="mb-1.5">
                      <StatusPill tone={turn.response.ai_used ? "lavender" : "amber"}>
                        {turn.response.ai_used ? "إجابة Gemini" : "إجابة من البيانات (بدون ذكاء اصطناعي)"}
                      </StatusPill>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#172033]">
                      {turn.response.answer}
                    </p>
                    {turn.response.data !== undefined && turn.response.data !== null && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs font-bold text-[#64748b]">
                          البيانات الداعمة
                        </summary>
                        <pre
                          dir="ltr"
                          className="mt-1 max-h-48 overflow-auto rounded-btn bg-white p-3 text-left text-[13px] ring-1 ring-[#e5eaf1]"
                        >
                          {JSON.stringify(localizeDataForDisplay(turn.response.data), null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
