"use client";
import { useEffect, useRef } from "react";

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onClose={onClose} onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="sheet">
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button type="button" className="icon" aria-label="Fechar" onClick={() => ref.current?.close()}>×</button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
