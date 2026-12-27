"use client";
import { useEffect } from "react";

/** Tira o menu do botão direito / toque longo e o arrasto, e mantém as folhas acima do teclado do celular. */
export function AppFeel() {
  useEffect(() => {
    // Nos campos tudo continua, para dar para colar.
    const block = (e: Event) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); };
    const events = ["contextmenu", "dragstart"];
    events.forEach(n => document.addEventListener(n, block));
    // O Safari do iPhone só mostra o estado "apertado" se alguém ouvir o toque.
    const touch = () => {};
    document.addEventListener("touchstart", touch, { passive: true });
    // O iPhone não encolhe a página quando o teclado abre; só a "janela visível" muda.
    const view = window.visualViewport;
    const keyboard = () => {
      if (!view) return;
      const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop);
      document.documentElement.style.setProperty("--keyboard", `${Math.round(covered)}px`);
      if (covered) document.activeElement?.closest("dialog") && document.activeElement.scrollIntoView({ block: "nearest" });
    };
    view?.addEventListener("resize", keyboard);
    view?.addEventListener("scroll", keyboard);
    return () => {
      events.forEach(n => document.removeEventListener(n, block));
      document.removeEventListener("touchstart", touch);
      view?.removeEventListener("resize", keyboard);
      view?.removeEventListener("scroll", keyboard);
    };
  }, []);
  return null;
}
