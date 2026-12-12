import { AgentPanel } from "./components/AgentPanel";
import { FollowupsPanel } from "./components/FollowupsPanel";
import { PetsPanel } from "./components/PetsPanel";
import { ScanPanel } from "./components/ScanPanel";

export function App() {
  return (
    <>
      <header className="app-header">
        <h1>Clinic Ops</h1>
        <p>Patients (CRUD) · live background safety scan (cron + queue + pub/sub) · recall agent (orchestrator + scraper + API + MCP)</p>
      </header>
      <main className="layout">
        <div className="column">
          <PetsPanel />
          <FollowupsPanel />
        </div>
        <div className="column">
          <AgentPanel />
          <ScanPanel />
        </div>
      </main>
    </>
  );
}
