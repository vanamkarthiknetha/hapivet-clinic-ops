import { useCallback, useEffect, useRef, useState } from "react";
import type { ClinicEvent } from "./types";

// ---- Live events: ONE EventSource for the whole app, shared by every component ----

type Listener = (event: ClinicEvent) => void;
const listeners = new Set<Listener>();
const reconnectListeners = new Set<() => void>();
const RECONNECT_DELAY_MS = 3000;
let eventSource: EventSource | undefined;
let connectedBefore = false;

function connectEvents(): EventSource {
  const source = new EventSource("/api/events");
  // Events sent while we were disconnected are lost, so a reconnect tells the app to refetch.
  source.onopen = () => {
    if (connectedBefore) reconnectListeners.forEach((listener) => listener());
    connectedBefore = true;
  };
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

/** Calls `onReconnect` when the live connection comes back after a drop (e.g. the API restarted). */
export function useOnReconnect(onReconnect: () => void): void {
  const latest = useRef(onReconnect);
  latest.current = onReconnect;

  useEffect(() => {
    const listener = () => latest.current();
    reconnectListeners.add(listener);
    return () => void reconnectListeners.delete(listener);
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

// ---- Lists ----

/** Splits `items` into pages. The page is clamped, so deleting the last row of the last page still shows rows. */
export function usePagination<T>(items: T[], pageSize: number) {
  const [requestedPage, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const start = (page - 1) * pageSize;
  return {
    pageItems: items.slice(start, start + pageSize),
    page,
    pageCount,
    setPage,
    from: items.length === 0 ? 0 : start + 1,
    to: Math.min(start + pageSize, items.length),
    total: items.length,
  };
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
