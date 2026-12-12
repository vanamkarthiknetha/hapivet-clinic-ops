import { useEffect, useState } from "react";
import { api } from "../api";
import { useClinicEvents } from "../hooks";
import type { AgentRun, AgentStep } from "../types";

type RunView = Pick<AgentRun, "id" | "status" | "steps" | "summary">;
const newRun = (id: number): RunView => ({ id, status: "running", steps: [], summary: null });

/** Task 2 - the agent. Shows the orchestrator's trace live as it calls tools. */
export function AgentPanel() {
  const [goal, setGoal] = useState("");
  const [run, setRun] = useState<RunView | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      // Also follows runs started by the scan-alert subscriber, unless one is already on screen.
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

  return (
    <section className="card">
      <header className="card-header">
        <h2>Recall & safety agent</h2>
        <button onClick={start} disabled={run?.status === "running"}>
          {run?.status === "running" ? "Running..." : "Run agent"}
        </button>
      </header>
      <textarea value={goal} onChange={(e) => setGoal(e.target.value)} rows={3} />
      {error && <p className="error">{error}</p>}

      {run && (
        <>
          <p className="muted">
            Run #{run.id} - <span className={`status ${run.status}`}>{run.status}</span>
          </p>
          <ol className="trace">
            {run.steps.map((step, index) => (
              <StepItem key={index} step={step} />
            ))}
          </ol>
          {run.summary && run.status !== "running" && (
            <div className={`summary ${run.status}`}>
              <strong>{run.status === "completed" ? "Summary" : "Error"}</strong>
              <p>{run.summary}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function StepItem({ step }: { step: AgentStep }) {
  switch (step.kind) {
    case "info":
      return <li className="muted">{step.text}</li>;
    case "message":
      return <li className="message">{step.text}</li>;
    case "tool_call":
      return (
        <li>
          <span className={`badge ${step.source}`}>{step.source}</span> <code>{step.tool}</code>{" "}
          <code className="muted">{JSON.stringify(step.input)}</code>
        </li>
      );
    case "tool_result":
      return (
        <li>
          <details>
            <summary className="muted">result of {step.tool}</summary>
            <pre>{step.output}</pre>
          </details>
        </li>
      );
    case "tool_error":
      return <li className="error">{step.tool} failed: {step.error}</li>;
  }
}
