import type { Settings } from "../types";

/** A three-step explanation of the dashboard for someone seeing it for the first time. */
export function HowItWorks({ settings }: { settings: Settings }) {
  const steps = [
    {
      title: "Automatic safety check",
      text: `${capitalize(settings.scanSchedule)}, each patient's medication is compared with the FDA's database of reported side effects.`,
    },
    {
      title: "AI assistant investigates",
      text: settings.autoInvestigate
        ? "When the check flags a medication, the assistant reads the latest FDA recalls and finds which patients are affected."
        : 'Press "Check recalls & safety now": the assistant reads the latest FDA recalls and finds which patients are affected.',
    },
    {
      title: "You decide",
      text: "The assistant only drafts messages to owners. Nothing reaches an owner unless you approve it.",
    },
  ];

  return (
    <details className="how-it-works" open>
      <summary>How this dashboard works</summary>
      <ol>
        {steps.map((step, index) => (
          <li key={step.title}>
            <span className="step-number">{index + 1}</span>
            <div>
              <strong>{step.title}</strong>
              <p>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
