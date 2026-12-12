import { api } from "./api";
import { useClinicEvents, useLoader, useOnReconnect } from "./hooks";
import type { Settings } from "./types";

/**
 * The dashboard's shared data, loaded once and kept fresh by live events, so every panel
 * (summary cards, patients, review queue) shows the same numbers at the same time.
 */
export function useClinicData() {
  const pets = useLoader(api.listPets, []);
  const followups = useLoader(api.listFollowups, []);
  const settings = useLoader<Settings | null>(api.settings, null);

  useClinicEvents((event) => {
    // scan.progress: the worker has just saved a pet's new safety result.
    if (event.type === "pets.changed" || event.type === "scan.progress") void pets.reload();
    const drafted = event.type === "agent.step" && event.step.kind === "tool_result" && event.step.tool === "create_followup_draft";
    // pets.changed: a deleted pet takes its messages with it, and renames must show too.
    if (drafted || event.type === "agent.finished" || event.type === "pets.changed") void followups.reload();
  });

  useOnReconnect(() => {
    void pets.reload();
    void followups.reload();
  });

  return { pets, followups, settings };
}
