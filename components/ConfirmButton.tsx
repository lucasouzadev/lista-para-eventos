"use client";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

/** Dois toques no lugar da caixa "tem certeza?" do navegador. */
export function ConfirmButton({ label, again, onConfirm }: { label: string; again: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button type="button" className={`link danger${armed ? " armed" : ""}`} onClick={() => (armed ? onConfirm() : setArmed(true))}>
      <Trash2 size={18} aria-hidden /><span aria-live="polite">{armed ? again : label}</span>
    </button>
  );
}
