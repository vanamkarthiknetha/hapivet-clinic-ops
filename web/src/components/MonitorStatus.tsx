import { useNow } from "../hooks";
import { overview, timeAgo } from "../presentation";
import type { Pet, Settings } from "../types";
import type { useAssistant } from "../useAssistant";
import type { useSafetyCheck } from "../useSafetyCheck";

type Props = {
  safety: ReturnType<typeof useSafetyCheck>;
  assistant: ReturnType<typeof useAssistant>;
  pets: Pet[];
  settings: Settings;
  onOpen: () => void;
};

/** Top-right status: reassures the user the app is watching, and says when it is busy. Click for details. */
export function MonitorStatus({ safety, assistant, pets, settings, onOpen }: Props) {
  const now = useNow(30_000);
  const { lastCheckedAt } = overview(pets, settings.alertThreshold);
  const { progress } = safety;

  return (
    <button className="monitor" onClick={onOpen} title="See what the app has been doing">
      <span className={`dot ${progress ? "busy" : "ok"}`} />
      {progress
        ? `Checking patients... ${progress.done} of ${progress.total}`
        : `Monitoring your patients · last check ${lastCheckedAt ? timeAgo(lastCheckedAt, now) : "pending"}`}
      {assistant.running && <span className="pill outline warn">✦ AI assistant is investigating...</span>}
    </button>
  );
}
