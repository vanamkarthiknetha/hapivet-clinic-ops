import { useState } from "react";
import { describeStep, plainText } from "../presentation";
import type { Pet, Settings } from "../types";
import type { useAssistant } from "../useAssistant";
import { AgentTrace } from "./AgentTrace";
import { TabHeader } from "./Tabs";

type Props = { assistant: ReturnType<typeof useAssistant>; pets: Pet[]; settings: Settings };

/** The AI assistant (the agent): what it is doing right now, in plain words, and what it found. */
export function AssistantSection({ assistant, pets, settings }: Props) {
  const { goal, setGoal, run, error, start, running } = assistant;
  const [showTechnical, setShowTechnical] = useState(false);
  const petName = (id: number) => pets.find((pet) => pet.id === id)?.name;
  const activity = run?.steps.flatMap((step) => describeStep(step, petName) ?? []) ?? [];

  return (
    <>
      <TabHeader
        title="✦ AI assistant"
        action={<button className="outline" onClick={start} disabled={running}>{running ? "Working..." : "Investigate now"}</button>}
        info={running ? "Investigating..." : run ? (run.status === "completed" ? "Last investigation finished" : "Last investigation failed") : "No investigation yet"}
        intro={
          settings.autoInvestigate
            ? "Starts by itself when a safety check flags a patient for the first time. It reads the latest FDA recalls, checks the flagged patients, and drafts messages to their owners for you to approve."
            : "Reads the latest FDA recalls, finds which of your patients are affected, checks their medications, and drafts messages to owners for you to approve."
        }
      />
      <details className="goal">
        <summary>Change what the assistant is asked to do</summary>
        <textarea value={goal} onChange={(e) => setGoal(e.target.value)} rows={4} />
      </details>
      {error && <p className="error">{error}</p>}

      {!run && <p className="empty">No investigation yet. When one runs, you can watch each step here as it happens.</p>}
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
    </>
  );
}
