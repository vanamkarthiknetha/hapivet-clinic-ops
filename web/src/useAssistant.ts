import { useEffect, useState } from "react";
import { api } from "./api";
import { useClinicEvents } from "./hooks";
import type { AgentRun } from "./types";

export type RunView = Pick<AgentRun, "id" | "status" | "steps" | "summary">;
const newRun = (id: number): RunView => ({ id, status: "running", steps: [], summary: null });

/** Live state of the AI assistant (the agent): the current run, its steps as they stream in, and how to start one. */
export function useAssistant() {
  const [goal, setGoal] = useState("");
  const [run, setRun] = useState<RunView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.defaultGoal().then(({ goal }) => setGoal(goal), () => {});
    // Show the latest investigation (finished or still running), so a reload or a run started
    // automatically while the page was closed is still visible.
    api
      .listAgentRuns()
      .then(([latest]) => (latest ? api.getAgentRun(latest.id) : null))
      .then((latest) => latest && setRun((current) => current ?? latest), () => {});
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

  return { goal, setGoal, run, error, start, running: runningId !== null };
}
