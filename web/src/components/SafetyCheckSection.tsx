import { useNow } from "../hooks";
import { overview, plural, timeAgo } from "../presentation";
import type { Pet, Settings } from "../types";
import type { useSafetyCheck } from "../useSafetyCheck";
import { TabHeader } from "./Tabs";

type Props = { safety: ReturnType<typeof useSafetyCheck>; pets: Pet[]; settings: Settings };

/** The background safety check (cron + queue + pub/sub): live progress and what each check found. */
export function SafetyCheckSection({ safety, pets, settings }: Props) {
  const now = useNow(30_000);
  const { progress, feed, error, notice, checkNow } = safety;
  const { onMedication, needReview, lastCheckedAt } = overview(pets, settings.alertThreshold);
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <>
      <TabHeader
        title="♥ Automatic safety checks"
        action={<button className="outline" onClick={checkNow} disabled={progress !== null}>{progress ? "Checking..." : "Check now"}</button>}
        info={`Runs by itself ${settings.scanSchedule}`}
        intro="Compares each patient's medication with side effects reported to the FDA, and flags the risky ones. Progress appears here live."
      />
      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">ℹ {notice}</p>}

      {progress ? (
        <div className="status-box">
          <strong>
            Checking {progress.done} of {progress.total}
          </strong>
          {progress.latest && <span className="muted"> · latest: {progress.latest}</span>}
          <div className="progress">
            <div className="progress-bar" style={{ width: `${percent}%` }} />
          </div>
        </div>
      ) : (
        <div className="status-box">
          {lastCheckedAt ? (
            <>
              <strong>Last check {timeAgo(lastCheckedAt, now)}</strong>
              <span className="muted">
                {" "}
                · {plural(onMedication, "patient")} on medication ·{" "}
                {needReview.length > 0 ? `${needReview.length} need${needReview.length === 1 ? "s" : ""} review` : "no alerts"}
              </span>
            </>
          ) : (
            <strong>No check has run yet.</strong>
          )}
        </div>
      )}

      <table className="data-table feed">
        <thead>
          <tr>
            <th>Time</th>
            <th>What happened</th>
          </tr>
        </thead>
        <tbody>
          {feed.length === 0 && (
            <tr>
              <td colSpan={2} className="muted">Live updates appear here while a check runs.</td>
            </tr>
          )}
          {feed.map((line, index) => (
            <tr key={`${line.at}-${index}`} className={line.tone}>
              <td className="muted nowrap">{new Date(line.at).toLocaleTimeString()}</td>
              <td>{line.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
