import { useState } from "react";
import { api } from "../api";
import { useClinicEvents, useNow } from "../hooks";
import { describeScanEvent, overview, plural, timeAgo, type Line, type ScanEvent } from "../presentation";
import type { Pet, Settings } from "../types";

type Progress = { done: number; total: number; latest?: string };
const MAX_FEED_ITEMS = 40;

/**
 * The background safety check (cron + queue + pub/sub). Progress arrives live from the worker,
 * so a check started by the schedule shows up here exactly like one started with the button.
 */
export function SafetyCheckPanel({ pets, settings }: { pets: Pet[]; settings: Settings }) {
  const now = useNow(30_000);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [feed, setFeed] = useState<(Line & { at: string })[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { onMedication, needReview, lastCheckedAt } = overview(pets, settings.alertThreshold);

  useClinicEvents((event) => {
    if (!event.type.startsWith("scan.")) return;
    const scanEvent = event as ScanEvent;
    if (scanEvent.type === "scan.started") setProgress({ done: 0, total: scanEvent.total });
    if (scanEvent.type === "scan.progress") {
      setProgress({ done: scanEvent.done, total: scanEvent.total, latest: `${scanEvent.petName} (${scanEvent.medication})` });
    }
    if (scanEvent.type === "scan.completed" || scanEvent.type === "scan.failed") setProgress(null);

    const line = describeScanEvent(scanEvent, settings.alertThreshold);
    if (line) setFeed((items) => [{ ...line, at: scanEvent.at }, ...items].slice(0, MAX_FEED_ITEMS));
  });

  const checkNow = () => api.runScanNow().then(() => setError(null), (err: Error) => setError(err.message));
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section className="card">
      <header className="card-header">
        <div>
          <h2>Medication safety check</h2>
          <p className="muted">
            Runs automatically {settings.scanSchedule}: compares each patient's medication with side effects reported to the
            FDA.
          </p>
        </div>
        <button onClick={checkNow} disabled={progress !== null}>{progress ? "Checking..." : "Check now"}</button>
      </header>
      {error && <p className="error">{error}</p>}

      {progress ? (
        <div>
          <p className="status-line">
            Checking {progress.done} of {progress.total}
            {progress.latest && <span className="muted"> · latest: {progress.latest}</span>}
          </p>
          <div className="progress">
            <div className="progress-bar" style={{ width: `${percent}%` }} />
          </div>
        </div>
      ) : (
        <p className="status-line">
          {lastCheckedAt
            ? `Last check ${timeAgo(lastCheckedAt, now)}: ${plural(onMedication, "patient")} on medication, ${
                needReview.length > 0 ? `${needReview.length} need${needReview.length === 1 ? "s" : ""} review` : "no alerts"
              }.`
            : "No check has run yet."}
        </p>
      )}

      <h3>Activity</h3>
      <ul className="feed">
        {feed.length === 0 && <li className="muted">Live updates appear here while a check runs.</li>}
        {feed.map((line, index) => (
          <li key={`${line.at}-${index}`} className={line.tone}>
            <time>{new Date(line.at).toLocaleTimeString()}</time> {line.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
