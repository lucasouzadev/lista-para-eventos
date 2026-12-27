"use client";
import { Check, ChevronDown, Ellipsis, ExternalLink, House, ListPlus, MapPin, Pencil, Plus, Share, SlidersVertical } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, api, forget, remember, saveOrder, savedOrder } from "@/lib/client";
import { entryLabel, groupItems, sortGroups, type Group, type Item, type Order } from "@/lib/items";
import type { List } from "@/lib/store";
import { mapsLinks, totalLabel } from "@/lib/text";
import { ConfirmButton } from "./ConfirmButton";
import { CoverPicker } from "./CoverPicker";
import { Dialog } from "./Dialog";
import { ItemForm } from "./ItemForm";
import { ListForm } from "./ListForm";
import { Popover } from "./Popover";
import { ShareSheet } from "./ShareSheet";

const EVERY = 5000;
const ORDERS: [Order, string][] = [["old", "Mais antigos"], ["new", "Recentes"], ["az", "A–Z"]];
type Open = "add" | "maps" | "share" | "new" | "edit" | { item: Item } | null;

export function ListView({ initial }: { initial: List }) {
  const router = useRouter();
  const [list, setList] = useState(initial);
  const [open, setOpen] = useState<Open>(null);
  const [order, setOrder] = useState<Order>("old");
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const groups = useMemo(() => sortGroups(groupItems(list.items, list.kind), order, list.items.map(i => i.id)), [list, order]);
  const names = list.kind === "names", total = list.items.length, full = total >= (list.limit ?? 300);
  const close = () => setOpen(null);

  const refresh = useCallback(async () => {
    try { setList(await api<List>("GET", `/${initial.id}`)); setError(""); }
    catch (e) { setError((e as Error).message); if ((e as ApiError).status === 404) forget([initial.id]); }
  }, [initial.id]);

  useEffect(() => {
    setOrder(savedOrder());
    remember({ id: initial.id, title: initial.title }, initial.lists.map(l => l.id));
    refresh();
    const tick = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(tick, EVERY);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [initial, refresh]);

  // O ✓ no botão + dura um instante; o texto fica só para o leitor de tela.
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(""), 1600);
    return () => clearTimeout(timer);
  }, [done]);

  const finish = (message: string) => { close(); setDone(message); };
  async function removeList() {
    try {
      await api("DELETE", `/${list.id}`);
      forget([list.id]);
      const next = list.lists.find(l => l.id !== list.id);
      router.replace(next ? `/l/${next.id}` : "/");
    } catch (e) { close(); setError((e as Error).message); }
  }

  const link = (e: Item) => e.link && (
    <a className="out" href={e.link} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Abrir link de ${e.person || e.name}`}>abrir link <ExternalLink size={16} aria-hidden /></a>
  );
  // Quem pode mudar toca na linha; para os outros ela é só texto.
  const row = (e: Item, children: React.ReactNode) => e.mine || list.owner
    ? <button type="button" className="entry" aria-label={`Editar ${e.name}${e.person ? ` de ${e.person}` : ""}`} onClick={() => setOpen({ item: e })}><span>{children}</span><Pencil size={16} aria-hidden /></button>
    : <div className="entry"><span>{children}</span></div>;
  const who = (g: Group, e: Item) => <span className="who">{entryLabel(g, e)}{e.mine && <small>{" · você"}</small>}</span>;

  return (
    <main className="page list">
      <header className="hero" data-cover={list.cover ? "" : undefined}>
        {list.cover && <img className="cover" src={`/api/lists/${list.id}/cover?v=${list.cover}`} alt="" />}
        <div className="more">
          <Popover label="Menu" panel="below end" className="dots" trigger={<Ellipsis aria-hidden />}>
            {done => (
              <>
                <Link href="/" onClick={done}><House size={20} aria-hidden />Início</Link>
                {list.owner && <button type="button" onClick={() => { done(); setOpen("new"); }}><ListPlus size={20} aria-hidden />Nova lista</button>}
                {list.owner && <button type="button" onClick={() => { done(); setOpen("edit"); }}><Pencil size={20} aria-hidden />Editar lista</button>}
              </>
            )}
          </Popover>
        </div>
        <h1>
          {list.lists.length > 1 ? (
            <Popover panel="below" className="switch" trigger={<>{list.title}<ChevronDown aria-hidden /></>}>
              {done => list.lists.map(l => <Link key={l.id} href={`/l/${l.id}`} aria-current={l.id === list.id ? "page" : undefined} onClick={done}>{l.title} <small>{l.count}</small></Link>)}
            </Popover>
          ) : list.title}
        </h1>
        {list.description && <p className="description">{list.description}</p>}
        {list.address && <button type="button" className="address" onClick={() => setOpen("maps")}><MapPin size={18} aria-hidden /><span>{list.address}</span></button>}
      </header>
      {error && <p role="alert" className="error">{error}</p>}

      <section aria-label="Na lista">
        {!total && <p className="empty">Ninguém colocou nada ainda.</p>}
        <ul className="items">
          {groups.map(g => (
            <li key={g.key}>
              {g.count === 1 ? (
                <>
                  {row(g.entries[0], <><b>{g.name}</b>{!names && who(g, g.entries[0])}</>)}
                  {link(g.entries[0])}
                </>
              ) : (
                <>
                  <div className="name"><b>{g.name}</b><span className="count">{g.count}x</span></div>
                  <ul>{g.entries.map(e => <li key={e.id}>{row(e, names ? <span className="who">{e.name}</span> : who(g, e))}{link(e)}</li>)}</ul>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      <p role="status" className="sr">{done}</p>
      <div className="dock">
        <div className="pill">
          <Popover label="Filtrar" panel="above" className={order === "old" ? undefined : "sorted"} trigger={<SlidersVertical aria-hidden />}>
            {done => ORDERS.map(([value, text]) => (
              <button key={value} type="button" aria-pressed={order === value} onClick={() => { setOrder(value); saveOrder(value); done(); }}>
                {text}{order === value && <Check size={18} aria-hidden />}
              </button>
            ))}
          </Popover>
          <button type="button" aria-label="Compartilhar" aria-expanded={open === "share"} onClick={() => setOpen("share")}><Share aria-hidden /></button>
        </div>
        <button type="button" className="round" aria-label="Adicionar à lista" aria-expanded={open === "add"} data-ok={done ? "" : undefined} onClick={() => { setDone(""); setOpen("add"); }}>{done ? <Check aria-hidden /> : <Plus aria-hidden />}</button>
      </div>

      {open === "add" && (
        <Dialog title={names ? "colocar nome" : "novo item"} onClose={close}>
          {list.limit && <p className="muted">{totalLabel(groups, list)}</p>}
          {full
            ? <p className="taken"><b>A lista está cheia.</b> Se alguém sair, abre uma vaga aqui.</p>
            : <ItemForm list={list} groups={groups} refresh={refresh} onDone={finish} />}
        </Dialog>
      )}
      {typeof open === "object" && open && (
        <Dialog title={names ? "editar nome" : "editar item"} onClose={close}>
          <ItemForm list={list} groups={groups} item={open.item} refresh={refresh} onDone={finish} />
        </Dialog>
      )}
      {open === "maps" && (
        <Dialog title="como chegar" onClose={close}>
          <p>{list.address}</p>
          <div className="row">
            {Object.entries(mapsLinks(list.address)).map(([app, href]) => (
              <a key={app} className="button quiet" href={href} target="_blank" rel="noopener noreferrer">{app === "google" ? "Google Maps" : "Apple Maps"}</a>
            ))}
          </div>
        </Dialog>
      )}
      {open === "share" && <ShareSheet list={list} groups={groups} onClose={close} />}
      {open === "new" && (
        <Dialog title="nova lista" onClose={close}>
          <p className="muted">Ela aparece no mesmo link, tocando no nome da lista.</p>
          <ListForm action="Criar lista" address={list.address} placeholder="Jogos, convidados…" onSave={async f => {
            const { id } = await api<{ id: string }>("POST", "", { ...f, sibling: list.id });
            router.push(`/l/${id}`);
          }} />
        </Dialog>
      )}
      {open === "edit" && (
        <Dialog title="editar lista" onClose={close}>
          <CoverPicker id={list.id} has={!!list.cover} refresh={refresh} />
          <ListForm initial={list} action="Salvar" placeholder="" onSave={async f => { await api("PATCH", `/${list.id}`, f); await refresh(); close(); }} />
          <ConfirmButton label="Apagar esta lista" again="Toque de novo: apaga tudo" onConfirm={removeList} />
        </Dialog>
      )}
    </main>
  );
}
