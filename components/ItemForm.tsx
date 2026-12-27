"use client";
import { useRef, useState } from "react";
import { ApiError, api, saveName, savedName } from "@/lib/client";
import { itemKey, joinNames, type Group, type Item } from "@/lib/items";
import type { List } from "@/lib/store";
import { ConfirmButton } from "./ConfirmButton";

type Props = { list: List; groups: Group[]; item?: Item; refresh: () => Promise<void>; onDone: (message: string) => void };

/** O mesmo formulário coloca um item e troca um que já está na lista. */
export function ItemForm({ list, groups, item, refresh, onDone }: Props) {
  const names = list.kind === "names";
  const [person, setPerson] = useState(() => item?.person ?? savedName()); // só monta depois de um toque: nunca no servidor
  const [name, setName] = useState(item?.name ?? "");
  const [link, setLink] = useState(item?.link ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const personRef = useRef<HTMLInputElement>(null), nameRef = useRef<HTMLInputElement>(null);
  const sending = useRef(false);

  const key = name.trim() ? itemKey(name, list.kind) : "";
  const same = item && key === itemKey(item.name, list.kind);
  const found = key && !same ? groups.find(g => g.key === key) : undefined;
  const entries = found?.entries.filter(e => e.id !== item?.id) ?? [];
  const taken = entries.length ? found : undefined;
  const others = joinNames(entries.filter(e => !e.mine).map(e => e.person));
  const several = entries.filter(e => !e.mine).length > 1;

  async function save(force: boolean) {
    if (!names && !person.trim()) { setError("Escreva o seu nome."); return personRef.current?.focus(); }
    if (!name.trim()) { setError(names ? "Escreva o nome." : "Escreva o item."); return nameRef.current?.focus(); }
    // Dois toques seguidos não podem mandar duas vezes.
    if ((taken && !force) || sending.current) return;
    sending.current = true; setBusy(true); setError("");
    try {
      await api(item ? "PATCH" : "POST", `/${list.id}/items${item ? `/${item.id}` : ""}`, { person, name, link, force });
      if (!names && !item) saveName(person.trim());
      await refresh();
      onDone(item ? "Alteração salva." : `${name.trim()} entrou na lista.`);
    } catch (e) {
      // Alguém colocou o mesmo item segundos antes: atualizar a lista já faz o aviso aparecer.
      if (!(e instanceof ApiError && e.reason === "duplicate")) setError((e as Error).message);
      await refresh();
    } finally { sending.current = false; setBusy(false); }
  }

  async function remove() {
    try { await api("DELETE", `/${list.id}/items/${item!.id}`); await refresh(); onDone(`${item!.name} saiu da lista.`); }
    catch (e) { setError((e as Error).message); }
  }

  return (
    <form className="fields add" noValidate onSubmit={e => { e.preventDefault(); save(false); }}>
      {!names && (
        <label>Seu nome
          <input ref={personRef} value={person} onChange={e => { setPerson(e.target.value); setError(""); }} maxLength={40} autoComplete="given-name" autoCapitalize="words" enterKeyHint="next"
            // "Enter" no teclado passa para o item em vez de enviar pela metade.
            onKeyDown={e => { if (e.key === "Enter" && !name.trim()) { e.preventDefault(); nameRef.current?.focus(); } }} />
        </label>
      )}
      <label>{names ? "Nome" : "O que você vai levar"}
        <input ref={nameRef} value={name} onChange={e => { setName(e.target.value); setError(""); }} maxLength={80} autoCapitalize={names ? "words" : "sentences"} enterKeyHint="send"
          placeholder={names ? "" : "Um item por vez"} autoComplete="off" aria-describedby="taken" />
      </label>
      <label>Link <span className="muted">(opcional)</span>
        <input value={link} onChange={e => { setLink(e.target.value); setError(""); }} inputMode="url" maxLength={500} placeholder="Loja, jogo, mercado…" autoComplete="off" autoCapitalize="none" enterKeyHint="send" />
      </label>
      <div id="taken" role="status">
        {taken && (
          <div className="taken">
            <p><b>{taken.name} já está na lista.</b>{" "}
              {names ? "" : others ? `${others} ${several ? "vão" : "vai"} levar.` : "Foi você quem colocou."}</p>
            <div className="row">
              <button type="button" className="button" onClick={() => { setName(""); nameRef.current?.focus(); }}>{names ? "Trocar nome" : "Trocar item"}</button>
              <button type="button" className="button quiet" disabled={busy} onClick={() => save(true)}>{item ? "Salvar assim" : names ? "É outra pessoa" : others ? "Levar também" : "Levar mais"}</button>
            </div>
          </div>
        )}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {!taken && <button className="button" disabled={busy}>{busy ? "Salvando…" : item ? "Salvar" : "Colocar na lista"}</button>}
      {item && <ConfirmButton label="Tirar da lista" again="Toque de novo para tirar" onConfirm={remove} />}
    </form>
  );
}
