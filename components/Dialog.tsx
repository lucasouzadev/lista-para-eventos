"use client";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), pressedOutside = useRef(false);
  useEffect(() => {
    if (ref.current?.open) return;
    ref.current?.showModal();
    // Sem isto o foco cai no botão de fechar, que aparece contornado sem ninguém ter pedido.
    ref.current?.focus();
  }, []);
  return (
    <dialog ref={ref} tabIndex={-1} aria-labelledby="dialog-title" onClose={onClose}
      // Só fecha se o toque começou fora: arrastar uma seleção para fora do campo não apaga o que se escreveu.
      onPointerDown={e => { pressedOutside.current = e.target === ref.current; }}
      onClick={e => { if (e.target === ref.current && pressedOutside.current) ref.current?.close(); }}>
      <div className="sheet">
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button type="button" className="icon" aria-label="Fechar" onClick={() => ref.current?.close()}><X aria-hidden /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
