// Pub/sub consumer #2 (the UI is #1): when a background scan flags patients that were not
// flagged before, the agent investigates automatically. Only NEW flags trigger it: the same
// pets stay flagged scan after scan, and re-investigating them every 10 minutes would waste
// LLM calls and draft duplicate messages. Turn off with AUTO_AGENT_ON_ALERT=false.
// startAgentRun does nothing while another run is in progress, so runs never stack.
import { subscribe } from "../events/eventBus";
import { startAgentRun } from "./orchestrator";

const alertGoal = (petNames: string[]) =>
  `The background safety scan just flagged these patients because their medications have many openFDA adverse-event reports: ${petNames.join(", ")}. Review them, check the latest FDA recalls for their food brands as well, and draft follow-ups to their owners where they are warranted.`;

export function investigateScanAlerts(): () => Promise<void> {
  return subscribe((event) => {
    if (event.type === "scan.completed" && event.newAlerts.length > 0) {
      startAgentRun(alertGoal(event.newAlerts)).catch(console.error);
    }
  });
}
