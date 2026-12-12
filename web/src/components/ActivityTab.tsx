import type { Pet, Settings } from "../types";
import type { useAssistant } from "../useAssistant";
import type { useSafetyCheck } from "../useSafetyCheck";
import { AssistantSection } from "./AssistantSection";
import { SafetyCheckSection } from "./SafetyCheckSection";

type Props = {
  assistant: ReturnType<typeof useAssistant>;
  safety: ReturnType<typeof useSafetyCheck>;
  pets: Pet[];
  settings: Settings;
};

/** What the app has been doing on its own: the AI assistant's investigations and the automatic safety checks. */
export function ActivityTab({ assistant, safety, pets, settings }: Props) {
  return (
    <>
      <section className="activity-section">
        <AssistantSection assistant={assistant} pets={pets} settings={settings} />
      </section>
      <section className="activity-section">
        <SafetyCheckSection safety={safety} pets={pets} settings={settings} />
      </section>
    </>
  );
}
