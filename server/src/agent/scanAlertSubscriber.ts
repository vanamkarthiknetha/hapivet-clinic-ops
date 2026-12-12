// Pub/sub consumer #2 (the UI is #1): when a background scan finishes with alerts,
// the agent investigates automatically. Enabled with AUTO_AGENT_ON_ALERT=true.
// startAgentRun does nothing while another run is in progress, so runs never stack.
import { subscribe } from "../events/eventBus";
import { startAgentRun } from "./orchestrator";

const ALERT_GOAL =
  "The background safety scan just flagged patients whose medications have many openFDA adverse-event reports. Review the flagged patients, check the latest FDA recalls for their food brands as well, and draft follow-ups where they are warranted.";

export function investigateScanAlerts(): () => Promise<void> {
  return subscribe((event) => {
    if (event.type === "scan.completed" && event.alerts > 0) {
      startAgentRun(ALERT_GOAL).catch(console.error);
    }
  });
}
