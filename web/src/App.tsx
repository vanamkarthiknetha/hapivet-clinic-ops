import { AssistantPanel } from "./components/AssistantPanel";
import { HowItWorks } from "./components/HowItWorks";
import { PatientsPanel } from "./components/PatientsPanel";
import { ReviewQueue } from "./components/ReviewQueue";
import { SafetyCheckPanel } from "./components/SafetyCheckPanel";
import { SummaryCards } from "./components/SummaryCards";
import { useClinicData } from "./useClinicData";

export function App() {
  const { pets, followups, settings } = useClinicData();

  return (
    <>
      <header className="app-header">
        <h1>Clinic Ops</h1>
        <p>
          Patient safety monitor: watches FDA recalls and medication side-effect reports for your patients, and drafts
          messages to owners for you to approve.
        </p>
      </header>
      <main>
        {!settings.data ? (
          <p className={settings.error ? "error" : "muted"}>
            {settings.error ? `Can't reach the clinic server: ${settings.error}` : "Loading..."}
          </p>
        ) : (
          <>
            <HowItWorks settings={settings.data} />
            <SummaryCards pets={pets.data} followups={followups.data} settings={settings.data} />
            <div className="layout">
              <div className="column">
                <ReviewQueue followups={followups.data} loadError={followups.error} onChange={followups.reload} />
                <PatientsPanel
                  pets={pets.data}
                  followups={followups.data}
                  threshold={settings.data.alertThreshold}
                  loadError={pets.error}
                  onChange={pets.reload}
                />
              </div>
              <div className="column">
                <AssistantPanel pets={pets.data} />
                <SafetyCheckPanel pets={pets.data} settings={settings.data} />
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}
