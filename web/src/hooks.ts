import { useCallback, useEffect, useRef, useState } from "react";
import type { ClinicEvent } from "./types";

// ---- Live events: ONE EventSource for the whole app, shared by every component ----

type Listener = (event: ClinicEvent) => void;
const listeners = new Set<Listener>();
let eventSource: EventSource | undefined;

function connectEvents(): EventSource {
  const source = new EventSource("/api/events"); // reconnects automatically if the server restarts
  source.onmessage = (message) => {
    const event = JSON.parse(message.data) as ClinicEvent;
    listeners.forEach((listener) => listener(event));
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

// ---- Data loading ----

/** Loads data on mount; `reload` fetches again. `load` must be a stable function. */
export function useLoader<T>(load: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(
    () =>
      load().then(
        (result) => (setData(result), setError(null)),
        (err: Error) => setError(err.message),
      ),
    [load],
  );
  useEffect(() => void reload(), [reload]);

  return { data, error, reload };
}
