import { useState } from "react";
import { api, ApiError } from "./api";
import { useClinicEvents, useOnReconnect } from "./hooks";
import { describeScanEvent, type Line, type ScanEvent } from "./presentation";

export type ScanProgress = { done: number; total: number; latest?: string };
export type FeedLine = Line & { at: string };
const MAX_FEED_ITEMS = 40;

/**
 * Live state of the background safety check (cron + queue + pub/sub). Progress arrives from the
 * worker over SSE, so a check started by the schedule shows up exactly like one started by a click.
 */
export function useSafetyCheck(threshold: number) {
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [feed, setFeed] = useState<FeedLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Functional updates: several events can arrive between renders, none may be lost.
  useClinicEvents((event) => {
    if (!event.type.startsWith("scan.")) return;
    const scanEvent = event as ScanEvent;
    if (scanEvent.type === "scan.started") {
      setProgress({ done: 0, total: scanEvent.total });
      setNotice(null);
    }
    if (scanEvent.type === "scan.progress") {
      setProgress({ done: scanEvent.done, total: scanEvent.total, latest: `${scanEvent.petName} (${scanEvent.medication})` });
    }
    if (scanEvent.type === "scan.completed" || scanEvent.type === "scan.failed") setProgress(null);

    const line = describeScanEvent(scanEvent, threshold);
    if (line) setFeed((items) => [{ ...line, at: scanEvent.at }, ...items].slice(0, MAX_FEED_ITEMS));
  });

  // Progress shown before a drop may be over by now; a check still running reports again within seconds.
  useOnReconnect(() => setProgress(null));

  const checkNow = () =>
    api.runScanNow().then(
      () => (setError(null), setNotice(null)),
      (err: Error) => {
        // 409: a check (maybe the scheduled one) is already running. Nothing went wrong; say so calmly.
        if (err instanceof ApiError && err.status === 409) {
          setError(null);
          setNotice("A safety check is already running. Results appear below as each patient is checked.");
        } else setError(err.message);
      },
    );

  return { progress, feed, error, notice, checkNow };
}
