"use client";
import { useEffect, useRef, useState } from "react";

type Props = { label?: string; className?: string; panel: string; trigger: React.ReactNode; children: (close: () => void) => React.ReactNode };

/** Menu preso ao botão: fecha com Esc, com toque fora ou ao escolher. */
export function Popover({ label, className, panel, trigger, children }: Props) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open]);
  return (
    <div className="pop">
      <button ref={button} type="button" className={className} aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>{trigger}</button>
      {open && (
        <>
          <button type="button" className="backdrop" tabIndex={-1} aria-hidden onClick={close} />
          <div className={`menu ${panel}`}>{children(close)}</div>
        </>
      )}
    </div>
  );
}
