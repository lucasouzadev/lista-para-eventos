"use client";
import { useEffect } from "react";

/** Tira o menu do botão direito / toque longo e o arrasto. Nos campos tudo continua, para dar para colar. */
export function AppFeel() {
  useEffect(() => {
    const block = (e: Event) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); };
    const events = ["contextmenu", "dragstart"];
    events.forEach(n => document.addEventListener(n, block));
    return () => events.forEach(n => document.removeEventListener(n, block));
  }, []);
  return null;
}
