import type { AgentStep } from "../types";

/** The raw orchestrator trace (which tool, from which source, with what input and output). For developers. */
export function AgentTrace({ steps }: { steps: AgentStep[] }) {
  return (
    <ol className="trace">
      {steps.map((step, index) => (
        <TraceItem key={index} step={step} />
      ))}
    </ol>
  );
}

function TraceItem({ step }: { step: AgentStep }) {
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
