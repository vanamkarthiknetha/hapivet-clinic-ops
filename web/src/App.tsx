import { useState } from "react";
import { ActivityTab } from "./components/ActivityTab";
import { MessagesTab } from "./components/MessagesTab";
import { MonitorStatus } from "./components/MonitorStatus";
import { PatientStrip } from "./components/PatientStrip";
import { PatientsTab } from "./components/PatientsTab";
import { Sidebar } from "./components/Sidebar";
import { Tabs, type TabItem } from "./components/Tabs";
import { overview } from "./presentation";
import type { Settings } from "./types";
import { useAssistant } from "./useAssistant";
import { useClinicData } from "./useClinicData";
import { useSafetyCheck } from "./useSafetyCheck";

type TabId = "messages" | "patients" | "activity";
type ClinicData = ReturnType<typeof useClinicData>;

export function App() {
  const data = useClinicData();
  const settings = data.settings.data;
  if (!settings) {
    return (
      <p className={`loading ${data.settings.error ? "error" : "muted"}`}>
        {data.settings.error ? `Can't reach the clinic server: ${data.settings.error}` : "Loading..."}
      </p>
    );
  }
  return <Dashboard data={data} settings={settings} />;
}

function Dashboard({ data: { pets, followups }, settings }: { data: ClinicData; settings: Settings }) {
  // The user's one job is reviewing messages, so that tab comes first.
  const [tab, setTab] = useState<TabId>("messages");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Live state lives here, not in the tabs, so the top-bar status shares it and switching tabs loses nothing.
  const safety = useSafetyCheck(settings.alertThreshold);
  const assistant = useAssistant();

  const { needReview } = overview(pets.data, settings.alertThreshold);
  const waiting = followups.data.filter((followup) => followup.status === "pending").length;
  // Until someone picks a patient, show the one most likely to need attention.
  const selected = pets.data.find((pet) => pet.id === selectedId) ?? needReview[0] ?? pets.data[0];

  const tabs: TabItem<TabId>[] = [
    { id: "messages", label: "Messages to review", icon: "✉", count: waiting, attention: waiting > 0 },
    { id: "patients", label: "Patients", icon: "🐾", count: pets.data.length },
    { id: "activity", label: assistant.running || safety.progress ? "Activity (working...)" : "Activity", icon: "⟳" },
  ];

  return (
    <div className="app">
      <Sidebar
        pets={pets.data}
        followups={followups.data}
        selected={selected}
        settings={settings}
        onSelectPet={setSelectedId}
        onOpenMessages={() => setTab("messages")}
      />
      <main className="main">
        {selected && <PatientStrip pet={selected} threshold={settings.alertThreshold} />}

        <div className="toolbar">
          <nav className="breadcrumb">
            <span>⌂ Home</span> › <strong>{tabs.find((item) => item.id === tab)?.label}</strong>
          </nav>
          <MonitorStatus safety={safety} assistant={assistant} pets={pets.data} settings={settings} onOpen={() => setTab("activity")} />
        </div>

        <section className="card tab-card">
          <Tabs tabs={tabs} active={tab} onChange={setTab} />
          {/* Every tab stays mounted (just hidden) so live progress keeps updating in the background. */}
          <div className="tab-body" hidden={tab !== "patients"}>
            <PatientsTab
              pets={pets.data}
              followups={followups.data}
              threshold={settings.alertThreshold}
              selectedId={selected?.id}
              loadError={pets.error}
              onSelectPet={setSelectedId}
              onChange={pets.reload}
            />
          </div>
          <div className="tab-body" hidden={tab !== "messages"}>
            <MessagesTab
              followups={followups.data}
              pets={pets.data}
              loadError={followups.error}
              onSelectPet={setSelectedId}
              onChange={followups.reload}
            />
          </div>
          <div className="tab-body" hidden={tab !== "activity"}>
            <ActivityTab assistant={assistant} safety={safety} pets={pets.data} settings={settings} />
          </div>
        </section>
      </main>
    </div>
  );
}
