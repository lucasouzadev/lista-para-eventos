"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, api, forget, remember } from "@/lib/client";
import { entryLabel, groupItems, type Item } from "@/lib/items";
import type { List } from "@/lib/store";
import { mapsLinks, totalLabel } from "@/lib/text";
import { AddForm } from "./AddForm";
import { Dialog } from "./Dialog";
import { ListForm } from "./ListForm";
import { ShareSheet } from "./ShareSheet";

const EVERY = 5000;

export function ListView({ initial }: { initial: List }) {
  const router = useRouter();
  const [list, setList] = useState(initial);
  const [open, setOpen] = useState<"share" | "new" | "edit" | null>(null);
  const [error, setError] = useState("");
  const groups = useMemo(() => groupItems(list.items, list.kind), [list]);
  const names = list.kind === "names", total = list.items.length, full = total >= (list.limit ?? 300);

  const refresh = useCallback(async () => {
    try { setList(await api<List>("GET", `/${initial.id}`)); setError(""); }
    catch (e) { setError((e as Error).message); if ((e as ApiError).status === 404) forget([initial.id]); }
  }, [initial.id]);

  useEffect(() => {
    remember({ id: initial.id, title: initial.title }, initial.lists.map(l => l.id));
    refresh();
    const tick = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(tick, EVERY);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [initial, refresh]);

  async function remove(item: Item) {
    if (!confirm(`Tirar "${item.name}"${item.person ? ` de ${item.person}` : ""} da lista?`)) return;
    try { await api("DELETE", `/${list.id}/items/${item.id}`); await refresh(); } catch (e) { setError((e as Error).message); }
  }
  async function removeList() {
    if (!confirm(`Apagar a lista "${list.title}" e tudo que está nela? Não dá para desfazer.`)) return;
    try {
      await api("DELETE", `/${list.id}`);
      forget([list.id]);
      const next = list.lists.find(l => l.id !== list.id);
      router.replace(next ? `/l/${next.id}` : "/");
    } catch (e) { setOpen(null); setError((e as Error).message); }
  }
  const cross = (item: Item) => (item.mine || list.owner) && (
    <button type="button" className="icon" aria-label={`Tirar ${item.name}${item.person ? ` de ${item.person}` : ""}`} onClick={() => remove(item)}>×</button>
  );

  return (
    <main className="page list">
      <Link href="/" className="logo">lista</Link>
      {(list.lists.length > 1 || list.owner) && (
        <nav aria-label="Listas deste link">
          {list.lists.map(l => <Link key={l.id} href={`/l/${l.id}`} aria-current={l.id === list.id ? "page" : undefined}>{l.title} <small>{l.count}</small></Link>)}
          {list.owner && <button type="button" onClick={() => setOpen("new")}>+ nova lista</button>}
        </nav>
      )}
      <h1>{list.title}</h1>
      {list.description && <p className="description">{list.description}</p>}
      {list.address && (
        <div className="place">
          <p>{list.address}</p>
          <div className="row">
            {Object.entries(mapsLinks(list.address)).map(([app, href]) => (
              <a key={app} className="button quiet" href={href} target="_blank" rel="noopener noreferrer">{app === "google" ? "Google Maps" : "Apple Maps"}</a>
            ))}
          </div>
        </div>
      )}
      <p className="muted meta">
        <span>{totalLabel(groups, list)}</span>
        {list.owner && <button type="button" className="link" onClick={() => setOpen("edit")}>editar lista</button>}
      </p>

      {full ? <p className="taken"><b>A lista está cheia.</b> Se alguém sair, abre uma vaga aqui.</p> : <AddForm list={list} groups={groups} refresh={refresh} />}
      {error && <p role="alert" className="error">{error}</p>}

      <section aria-label="Na lista">
        {!total && <p className="empty">Ninguém colocou nada ainda. {names ? "Comece pelo seu nome." : "Comece você."}</p>}
        <ul className="items">
          {groups.map(g => (
            <li key={g.key}>
              <div className="name"><b>{g.name}</b>{g.count > 1 && <span className="count">{g.count}x</span>}{names && g.count === 1 && cross(g.entries[0])}</div>
              {(!names || g.count > 1) && (
                <ul>{g.entries.map(e => <li key={e.id}><span>{names ? e.name : entryLabel(g, e)}{e.mine && !names && <small>{" · você"}</small>}</span>{cross(e)}</li>)}</ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="bar"><button type="button" className="button" onClick={() => setOpen("share")}>Compartilhar</button></div>

      {open === "share" && <ShareSheet list={list} groups={groups} onClose={() => setOpen(null)} />}
      {open === "new" && (
        <Dialog title="nova lista" onClose={() => setOpen(null)}>
          <p className="muted">Ela aparece no mesmo link, ao lado das outras.</p>
          <ListForm action="Criar lista" address={list.address} placeholder="Jogos, convidados…" onSave={async f => {
            const { id } = await api<{ id: string }>("POST", "", { ...f, sibling: list.id });
            router.push(`/l/${id}`);
          }} />
        </Dialog>
      )}
      {open === "edit" && (
        <Dialog title="editar lista" onClose={() => setOpen(null)}>
          <ListForm initial={list} action="Salvar" placeholder="" onSave={async f => { await api("PATCH", `/${list.id}`, f); await refresh(); setOpen(null); }} />
          <button type="button" className="link danger" onClick={removeList}>Apagar esta lista</button>
        </Dialog>
      )}
    </main>
  );
}
