import { useState } from "react";
import { api } from "../api";
import { useClinicEvents } from "../hooks";
import type { ClinicEvent } from "../types";

type ScanEvent = Extract<ClinicEvent, { type: `scan.${string}` }>;
const MAX_FEED_ITEMS = 40;

/** Task 3 - cron + queue + pub/sub. Everything here arrives live over SSE from the worker. */
export function ScanPanel() {
  const [feed, setFeed] = useState<ScanEvent[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useClinicEvents((event) => {
    if (!event.type.startsWith("scan.")) return;
    const scanEvent = event as ScanEvent;
    setFeed((items) => [scanEvent, ...items].slice(0, MAX_FEED_ITEMS));
    if (scanEvent.type === "scan.started") setProgress({ done: 0, total: scanEvent.total });
    if (scanEvent.type === "scan.progress") setProgress({ done: scanEvent.done, total: scanEvent.total });
  });

  const runNow = () => api.runScanNow().then(() => setError(null), (err: Error) => setError(err.message));
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  const scanning = progress !== null && progress.done < progress.total;

  return (
    <section className="card">
      <header className="card-header">
        <h2>Background safety scan</h2>
        <button onClick={runNow} disabled={scanning}>{scanning ? "Scanning..." : "Run scan now"}</button>
      </header>
      <p className="muted">
        A cron job queues a scan every few minutes. The worker checks each pet's medication against openFDA and
        publishes progress, which appears here live.
      </p>
      {error && <p className="error">{error}</p>}
      {progress && (
        <div className="progress" title={`${progress.done}/${progress.total}`}>
          <div className="progress-bar" style={{ width: `${percent}%` }} />
        </div>
      )}
      <ul className="feed">
        {feed.length === 0 && <li className="muted">Waiting for the next scan...</li>}
        {feed.map((event, index) => (
          <li key={`${event.at}-${index}`} className={event.type === "scan.alert" || event.type === "scan.failed" ? "alert" : ""}>
            <time>{new Date(event.at).toLocaleTimeString()}</time> {describe(event)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function describe(event: ScanEvent): string {
  switch (event.type) {
    case "scan.started":
      return `Scan #${event.jobId} started (${event.trigger}) - ${event.total} pets on medication`;
    case "scan.progress":
      if (event.error) return `${event.petName}: ${event.medication} - lookup failed (${event.error})`;
      if (event.reports === null) return `${event.petName}: ${event.medication} - no openFDA reports found (check the spelling)`;
      return `${event.petName}: ${event.medication} - ${event.reports.toLocaleString()} adverse-event reports`;
    case "scan.alert":
      return `ALERT ${event.petName}: ${event.medication} has ${event.reports.toLocaleString()} reports`;
    case "scan.completed":
      return `Scan #${event.jobId} finished - ${event.scanned} scanned, ${event.alerts} alert(s)`;
    case "scan.failed":
      return `Scan #${event.jobId} failed: ${event.error}`;
  }
}
