import { useEffect, useRef, type ReactNode } from "react";

type Props = { title: string; subtitle?: string; onClose: () => void; children: ReactNode };

/** A popup built on the native <dialog>: focus stays inside, Esc and the backdrop close it. */
export function Modal({ title, subtitle, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
    // Start in the first field rather than on the close button.
    dialog.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="modal"
      onCancel={(event) => {
        event.preventDefault(); // let the parent unmount us instead of the browser hiding us
        onClose();
      }}
      onClick={(event) => event.target === dialog.current && onClose()} // a click on the backdrop
    >
      <header className="modal-header">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        <button className="icon" aria-label="Close" onClick={onClose}>✕</button>
      </header>
      {children}
    </dialog>
  );
}
