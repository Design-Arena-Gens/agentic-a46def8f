"use client";

import { FormEvent, useMemo, useRef, useState } from "react";

type PlanStep = {
  id: string;
  title: string;
  objective: string;
  expectedOutcome?: string;
};

type StepExecution = PlanStep & {
  output: string;
  reasoning?: string;
  recommendations: string[];
  confidence: number | null;
};

type AgentTurn = {
  id: string;
  prompt: string;
  status: "thinking" | "ready" | "error";
  plan?: {
    goal: string;
    rationale?: string;
    steps: PlanStep[];
  };
  steps?: StepExecution[];
  final?: {
    answer: string;
    highlights?: string[];
    nextActions?: string[];
  };
  error?: string;
};

export default function Home() {
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [input, setInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const historyForAgent = useMemo(() => {
    return turns
      .filter((turn) => turn.status === "ready" && turn.final)
      .flatMap((turn) => [
        { role: "user" as const, content: turn.prompt, turnId: turn.id },
        {
          role: "assistant" as const,
          content: turn.final?.answer ?? "",
          turnId: turn.id,
        },
      ]);
  }, [turns]);

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      viewportRef.current?.scrollTo({
        top: viewportRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setGlobalError(null);

    const turnId = crypto.randomUUID();
    const nextTurn: AgentTurn = {
      id: turnId,
      prompt: trimmed,
      status: "thinking",
    };

    setTurns((previous) => [...previous, nextTurn]);
    setInput("");
    scrollToBottom();

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: trimmed,
          history: historyForAgent,
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;

        throw new Error(
          data?.error ??
            "The agent could not complete this request. Try again in a moment.",
        );
      }

      const payload = (await response.json()) as {
        plan: AgentTurn["plan"];
        steps: StepExecution[];
        final: AgentTurn["final"];
      };

      setTurns((previous) =>
        previous.map((turn) =>
          turn.id === turnId
            ? {
                ...turn,
                status: "ready",
                plan: payload.plan,
                steps: payload.steps,
                final: payload.final,
              }
            : turn,
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unexpected error. Please try again.";

      setGlobalError((prev) => prev ?? message);

      setTurns((previous) =>
        previous.map((turn) =>
          turn.id === turnId
            ? {
                ...turn,
                status: "error",
                error: message,
              }
            : turn,
        ),
      );
    } finally {
      setIsSubmitting(false);
      scrollToBottom();
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-50">
      <header className="border-b border-white/10 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-emerald-300">
              Agentic Intelligence
            </p>
            <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
              Deepseek-Class Strategy Agent
            </h1>
            <p className="mt-4 max-w-2xl text-sm text-slate-300 sm:text-base">
              Deploy a multi-stage reasoning engine that plans, executes, and
              synthesises answers with the precision of an elite research team.
              Provide any problem statement and watch the agent break it down,
              solve each component, and deliver decisive guidance.
            </p>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs text-slate-200 shadow">
            <p className="font-semibold text-emerald-200">
              Setup requirement
            </p>
            <p className="mt-2 leading-5 text-slate-300">
              Ensure <code className="text-emerald-200">OPENAI_API_KEY</code> is
              configured in your Vercel project (or local shell) before
              deploying.
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto flex h-full w-full max-w-6xl flex-col px-6 py-8">
          {globalError ? (
            <div className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {globalError}
            </div>
          ) : null}
          <div
            ref={viewportRef}
            className="flex-1 space-y-8 overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/40 p-6 shadow-inner"
          >
            {turns.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-white/10 bg-white/5 p-8 text-center text-sm text-slate-300">
                <p className="text-base font-medium text-slate-100">
                  Ready to orchestrate something ambitious?
                </p>
                <p className="max-w-md text-balance text-xs text-slate-300">
                  Describe a product vision, research task, strategic plan, or
                  deep technical problem. The agent will map the challenge,
                  execute each stage, and deliver a polished synthesis.
                </p>
                <div className="grid gap-2 text-left text-xs text-slate-200">
                  <p className="font-semibold text-emerald-200">
                    Try asking for:
                  </p>
                  <ul className="grid gap-1 text-slate-300">
                    <li>• Launch strategy for a privacy-first AI marketing SaaS</li>
                    <li>• Technical approach to fine-tune a code LLM on repos</li>
                    <li>• Comparative analysis of vector DBs for 50M embeddings</li>
                  </ul>
                </div>
              </div>
            ) : (
              turns.map((turn) => (
                <div key={turn.id} className="space-y-4">
                  <div className="flex justify-end">
                    <div className="max-w-xl rounded-2xl bg-emerald-500/20 px-5 py-4 text-sm text-emerald-100 shadow">
                      <p className="text-xs uppercase tracking-wide text-emerald-200">
                        You
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-slate-50">
                        {turn.prompt}
                      </p>
                    </div>
                  </div>

                  <div className="w-full rounded-3xl border border-white/10 bg-white/5 p-6 text-sm text-slate-100 shadow">
                    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-300">
                      Agent
                    </p>

                    {turn.status === "thinking" ? (
                      <div className="mt-4 grid gap-4">
                        <div className="h-3 w-28 animate-pulse rounded bg-white/10" />
                        <div className="h-2 w-full animate-pulse rounded bg-white/10" />
                        <div className="h-2 w-4/5 animate-pulse rounded bg-white/10" />
                        <div className="h-2 w-3/5 animate-pulse rounded bg-white/10" />
                      </div>
                    ) : null}

                    {turn.status === "error" && turn.error ? (
                      <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                        {turn.error}
                      </div>
                    ) : null}

                    {turn.status === "ready" && turn.plan && turn.steps && turn.final ? (
                      <div className="mt-5 space-y-6">
                        <section className="space-y-3 rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                          <h2 className="text-sm font-semibold text-emerald-200">
                            Mission Control
                          </h2>
                          <div className="grid gap-2 text-xs text-slate-300">
                            <p>
                              <span className="font-semibold text-slate-100">
                                Goal:
                              </span>{" "}
                              {turn.plan.goal}
                            </p>
                            {turn.plan.rationale ? (
                              <p>
                                <span className="font-semibold text-slate-100">
                                  Rationale:
                                </span>{" "}
                                {turn.plan.rationale}
                              </p>
                            ) : null}
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                              Execution Plan
                            </p>
                            <ol className="mt-3 space-y-3">
                              {turn.plan.steps.map((step, index) => (
                                <li
                                  key={`${step.id}-${index}`}
                                  className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-200"
                                >
                                  <p className="text-slate-100">
                                    <span className="mr-2 text-emerald-200">
                                      {index + 1}.
                                    </span>
                                    {step.title}
                                  </p>
                                  <p className="mt-2 text-slate-300">
                                    {step.objective}
                                  </p>
                                  {step.expectedOutcome ? (
                                    <p className="mt-2 text-slate-400">
                                      <span className="text-slate-200">
                                        Expected:
                                      </span>{" "}
                                      {step.expectedOutcome}
                                    </p>
                                  ) : null}
                                </li>
                              ))}
                            </ol>
                          </div>
                        </section>

                        <section className="space-y-3 rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                          <h2 className="text-sm font-semibold text-emerald-200">
                            Execution Trace
                          </h2>
                          <div className="space-y-4">
                            {turn.steps.map((step, index) => (
                              <div
                                key={`${step.id}-${index}`}
                                className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-200"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-slate-100">
                                    <span className="mr-2 text-emerald-200">
                                      Step {index + 1}
                                    </span>
                                    {step.title}
                                  </p>
                                  {typeof step.confidence === "number" ? (
                                    <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-200">
                                      {(step.confidence * 100).toFixed(0)}% confidence
                                    </span>
                                  ) : null}
                                </div>
                                {step.reasoning ? (
                                  <p className="mt-2 text-slate-300">
                                    {step.reasoning}
                                  </p>
                                ) : null}
                                <div className="mt-3 rounded-lg bg-slate-950/70 p-3 text-slate-200">
                                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                                    Output
                                  </p>
                                  <p className="mt-1 whitespace-pre-wrap text-slate-100">
                                    {step.output}
                                  </p>
                                </div>
                                {step.recommendations.length > 0 ? (
                                  <div className="mt-3">
                                    <p className="text-[11px] uppercase tracking-wide text-slate-400">
                                      Recommendations
                                    </p>
                                    <ul className="mt-1 grid gap-1 text-slate-300">
                                      {step.recommendations.map(
                                        (recommendation, recommendationIndex) => (
                                          <li key={recommendationIndex}>
                                            • {recommendation}
                                          </li>
                                        ),
                                      )}
                                    </ul>
                                  </div>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </section>

                        <section className="space-y-3 rounded-2xl border border-white/10 bg-emerald-500/10 p-4">
                          <h2 className="text-sm font-semibold text-emerald-200">
                            Synthesis
                          </h2>
                          <p className="whitespace-pre-wrap text-slate-100">
                            {turn.final.answer}
                          </p>
                          {turn.final.highlights && turn.final.highlights.length > 0 ? (
                            <div>
                              <p className="text-[11px] uppercase tracking-wide text-slate-400">
                                Highlights
                              </p>
                              <ul className="mt-2 grid gap-1 text-slate-200">
                                {turn.final.highlights.map((highlight, index) => (
                                  <li key={index}>• {highlight}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                          {turn.final.nextActions && turn.final.nextActions.length > 0 ? (
                            <div>
                              <p className="text-[11px] uppercase tracking-wide text-slate-400">
                                Next Actions
                              </p>
                              <ul className="mt-2 grid gap-1 text-slate-200">
                                {turn.final.nextActions.map((action, index) => (
                                  <li key={index}>• {action}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </section>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-8 flex flex-col gap-3 rounded-3xl border border-white/10 bg-slate-900/60 p-6 shadow-xl"
          >
            <label className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">
              Command the agent
            </label>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Example: Design a go-to-market plan for an AI knowledge worker assistant aimed at Fortune 500 legal teams."
              className="h-28 resize-none rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/40"
              disabled={isSubmitting}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <p>
                The agent runs a three-stage pipeline: strategic planning,
                stepwise execution, and synthesis.
              </p>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-emerald-400/50"
              >
                {isSubmitting ? (
                  <>
                    <span className="h-2 w-2 animate-ping rounded-full bg-slate-950" />
                    Orchestrating…
                  </>
                ) : (
                  <>
                    <span className="text-lg leading-none">⚡</span>
                    Execute Plan
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>

      <footer className="border-t border-white/10 bg-slate-950/80 py-5 text-xs text-slate-500">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 sm:flex-row sm:items-center sm:justify-between">
          <p>Deepseek-style orchestrator powered by OpenAI multi-agent flows.</p>
          <div className="flex gap-4">
            <a
              href="https://openai.com/"
              target="_blank"
              rel="noreferrer"
              className="text-slate-300 hover:text-emerald-200"
            >
              Model Provider
            </a>
            <a
              href="https://vercel.com/"
              target="_blank"
              rel="noreferrer"
              className="text-slate-300 hover:text-emerald-200"
            >
              Deploy on Vercel
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
