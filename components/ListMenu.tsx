"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { List } from "@/lib/store";

type Props = { list: List; onPick: (what: "share" | "new" | "edit") => void };

/** Tudo que não é a lista em si: as outras listas e as ações. */
export function ListMenu({ list, onPick }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open]);
  const pick = (what: "share" | "new" | "edit") => { setOpen(false); onPick(what); };

  return (
    <div className="more">
      <button type="button" className="icon" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>⋯</button>
      {open && (
        <>
          <button type="button" className="backdrop" tabIndex={-1} aria-hidden onClick={() => setOpen(false)} />
          <div className="menu">
            {list.lists.length > 1 && (
              <nav aria-label="Listas deste link">
                {list.lists.map(l => <Link key={l.id} href={`/l/${l.id}`} aria-current={l.id === list.id ? "page" : undefined} onClick={() => setOpen(false)}>{l.title} <small>{l.count}</small></Link>)}
              </nav>
            )}
            <button type="button" onClick={() => pick("share")}>Compartilhar</button>
            {list.owner && <button type="button" onClick={() => pick("new")}>Nova lista</button>}
            {list.owner && <button type="button" onClick={() => pick("edit")}>Editar lista</button>}
            <Link href="/">Início</Link>
          </div>
        </>
      )}
    </div>
  );
}
