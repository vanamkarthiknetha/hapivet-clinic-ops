import { useCallback, useEffect, useRef, useState } from "react";
import type { ClinicEvent } from "./types";

// ---- Live events: ONE EventSource for the whole app, shared by every component ----

type Listener = (event: ClinicEvent) => void;
const listeners = new Set<Listener>();
const RECONNECT_DELAY_MS = 3000;
let eventSource: EventSource | undefined;

function connectEvents(): EventSource {
  const source = new EventSource("/api/events");
  source.onmessage = (message) => {
    const event = JSON.parse(message.data) as ClinicEvent;
    listeners.forEach((listener) => listener(event));
  };
  // The browser retries on its own only after network errors. If the dev proxy answers
  // with an error status (e.g. 502 while the API restarts) it gives up, so we reconnect.
  source.onerror = () => {
    if (source.readyState === EventSource.CLOSED) {
      setTimeout(() => (eventSource = connectEvents()), RECONNECT_DELAY_MS);
    }
  };
  return source;
}

/** Calls `onEvent` for every server event while the component is mounted. */
export function useClinicEvents(onEvent: Listener): void {
  const latest = useRef(onEvent);
  latest.current = onEvent; // always call the newest closure without re-subscribing

  useEffect(() => {
    eventSource ??= connectEvents();
    const listener: Listener = (event) => latest.current(event);
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, []);
}

/** The current time, refreshed every `intervalMs`, so "3 min ago" labels stay true. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

// ---- Data loading ----

/** Loads data on mount; `reload` fetches again. `load` must be a stable function. */
export function useLoader<T>(load: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const reload = useCallback(() => {
    // Reloads can overlap (one per live event); only the newest response may update state.
    const request = ++latestRequest.current;
    const isLatest = () => request === latestRequest.current;
    return load().then(
      (result) => isLatest() && (setData(result), setError(null)),
      (err: Error) => isLatest() && setError(err.message),
    );
  }, [load]);
  useEffect(() => void reload(), [reload]);

  return { data, error, reload };
}
