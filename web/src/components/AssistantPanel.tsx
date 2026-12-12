import { useEffect, useState } from "react";
import { api } from "../api";
import { useClinicEvents } from "../hooks";
import { describeStep, plainText } from "../presentation";
import type { AgentRun, Pet } from "../types";
import { AgentTrace } from "./AgentTrace";

type RunView = Pick<AgentRun, "id" | "status" | "steps" | "summary">;
const newRun = (id: number): RunView => ({ id, status: "running", steps: [], summary: null });

/** The AI assistant (the agent). Shows live, in plain words, what it is doing and what it found. */
export function AssistantPanel({ pets }: { pets: Pet[] }) {
  const [goal, setGoal] = useState("");
  const [run, setRun] = useState<RunView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showTechnical, setShowTechnical] = useState(false);

  useEffect(() => {
    api.defaultGoal().then(({ goal }) => setGoal(goal), () => {});
    // After a page reload, pick up a run that is still in progress.
    api
      .listAgentRuns()
      .then(([latest]) => (latest?.status === "running" ? api.getAgentRun(latest.id) : null))
      .then((running) => running && setRun((current) => current ?? running), () => {});
  }, []);

  // Functional updates: several events can arrive between renders, none may be lost.
  useClinicEvents((event) => {
    if (event.type === "agent.started") {
      // Also follows runs started automatically after a safety alert, unless one is already on screen.
      setRun((current) => (current?.status === "running" ? current : newRun(event.runId)));
    }
    if (event.type === "agent.step") {
      setRun((current) => (current?.id === event.runId ? { ...current, steps: [...current.steps, event.step] } : current));
    }
    if (event.type === "agent.finished") {
      setRun((current) => (current?.id === event.runId ? { ...current, status: event.status, summary: event.summary } : current));
    }
  });

  // Safety net: if the live connection dropped and agent.finished was missed, sync from the server.
  const runningId = run?.status === "running" ? run.id : null;
  useEffect(() => {
    if (runningId === null) return;
    const timer = setInterval(() => {
      api.getAgentRun(runningId).then((latest) => latest.status !== "running" && setRun(latest), () => {});
    }, 10_000);
    return () => clearInterval(timer);
  }, [runningId]);

  const start = async () => {
    setError(null);
    try {
      const { runId } = await api.startAgentRun(goal);
      setRun((current) => (current?.id === runId ? current : newRun(runId))); // its events may already be here
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const petName = (id: number) => pets.find((pet) => pet.id === id)?.name;
  const activity = run?.steps.flatMap((step) => describeStep(step, petName) ?? []) ?? [];
  const running = run?.status === "running";

  return (
    <section className="card">
      <header className="card-header">
        <div>
          <h2>AI safety assistant</h2>
          <p className="muted">
            Reads the latest FDA recalls, finds which of your patients are affected, checks their medications, and drafts
            messages to owners for you to review.
          </p>
        </div>
        <button onClick={start} disabled={running}>{running ? "Working..." : "Check recalls & safety now"}</button>
      </header>
      <details className="goal">
        <summary>Change what the assistant is asked to do</summary>
        <textarea value={goal} onChange={(e) => setGoal(e.target.value)} rows={4} />
      </details>
      {error && <p className="error">{error}</p>}

      {!run && <p className="empty">Press the button to run a check. You can watch each step here as it happens.</p>}
      {run && (
        <>
          <ol className="activity">
            {activity.map((line, index) => (
              <li key={index} className={line.tone ?? (running && index === activity.length - 1 ? "current" : "done")}>
                {line.text}
              </li>
            ))}
            {running && activity.length === 0 && <li className="current">Getting started...</li>}
          </ol>

          {run.summary && !running && (
            <div className={`result ${run.status}`}>
              <strong>{run.status === "completed" ? "What the assistant found" : "The assistant stopped with an error"}</strong>
              <p>{plainText(run.summary)}</p>
            </div>
          )}

          <label className="toggle">
            <input type="checkbox" checked={showTechnical} onChange={(e) => setShowTechnical(e.target.checked)} />
            Show technical details (tools, inputs and raw results)
          </label>
          {showTechnical && <AgentTrace steps={run.steps} />}
        </>
      )}
    </section>
  );
}
