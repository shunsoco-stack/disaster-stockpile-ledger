"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Feedback, errorMessage } from "./ui";

export function ConfirmAction({
  label,
  title,
  children,
  confirmLabel,
  disabled,
  onConfirm,
}: {
  label: string;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState("");

  function accept() {
    if (!dialog.current?.open) return;
    try {
      onConfirm();
      dialog.current.close();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="button button-danger"
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => {
          setError("");
          dialog.current?.showModal();
          cancel.current?.focus();
        }}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        className="action-dialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClose={() => trigger.current?.focus()}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const edge = event.shiftKey ? cancel : confirm;
          if (document.activeElement !== edge.current) return;
          event.preventDefault();
          (event.shiftKey ? confirm : cancel).current?.focus();
        }}
      >
        <div className="stack">
          <h2 id={titleId}>{title}</h2>
          <div id={descriptionId}>{children}</div>
          <Feedback error={error} />
          <div className="form-actions">
            <button
              ref={cancel}
              type="button"
              className="button"
              onClick={() => dialog.current?.close()}
            >
              キャンセル
            </button>
            <button ref={confirm} type="button" className="button button-danger" onClick={accept}>
              {confirmLabel}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
