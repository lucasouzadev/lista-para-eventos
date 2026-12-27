"use client";
import { useEffect, useRef, useState } from "react";
import { ApiError, api, saveName, savedName } from "@/lib/client";
import { itemKey, joinNames, type Group } from "@/lib/items";
import type { List } from "@/lib/store";

type Props = { list: List; groups: Group[]; refresh: () => Promise<void>; onAdded: (name: string) => void };

export function AddForm({ list, groups, refresh, onAdded }: Props) {
  const names = list.kind === "names";
  const [person, setPerson] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const personRef = useRef<HTMLInputElement>(null), nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => setPerson(savedName()), []);

  const taken = name.trim() ? groups.find(g => g.key === itemKey(name, list.kind)) : undefined;
  const others = taken ? joinNames(taken.entries.filter(e => !e.mine).map(e => e.person)) : "";
  const several = taken ? taken.entries.filter(e => !e.mine).length > 1 : false;

  async function add(force: boolean) {
    if (!names && !person.trim()) { setError("Escreva o seu nome."); return personRef.current?.focus(); }
    if (taken && !force) return;
    setBusy(true); setError("");
    try {
      await api("POST", `/${list.id}/items`, { person, name, link, force });
      if (!names) saveName(person.trim());
      await refresh();
      onAdded(name.trim());
    } catch (e) {
      // Alguém colocou o mesmo item segundos antes: atualizar a lista já faz o aviso aparecer.
      if (!(e instanceof ApiError && e.reason === "duplicate")) setError((e as Error).message);
      await refresh();
    } finally { setBusy(false); }
  }

  return (
    <form className="fields add" onSubmit={e => { e.preventDefault(); add(false); }}>
      {!names && (
        <label>Seu nome
          <input ref={personRef} value={person} onChange={e => setPerson(e.target.value)} required maxLength={40} autoComplete="given-name" />
        </label>
      )}
      <label>{names ? "Nome" : "O que você vai levar"}
        <input ref={nameRef} value={name} onChange={e => { setName(e.target.value); setError(""); }} required maxLength={80}
          placeholder={names ? "" : "Um item por vez"} autoComplete="off" aria-describedby="taken" />
      </label>
      <label>Link <span className="muted">(opcional)</span>
        <input value={link} onChange={e => { setLink(e.target.value); setError(""); }} inputMode="url" maxLength={500} placeholder="Loja, jogo, mercado…" autoComplete="off" autoCapitalize="none" />
      </label>
      <div id="taken" role="status">
        {taken && (
          <div className="taken">
            <p><b>{taken.name} já está na lista.</b>{" "}
              {names ? "" : others ? `${others} ${several ? "vão" : "vai"} levar.` : "Foi você quem colocou."}</p>
            <div className="row">
              <button type="button" className="button" onClick={() => { setName(""); nameRef.current?.focus(); }}>{names ? "Trocar nome" : "Trocar item"}</button>
              <button type="button" className="button quiet" disabled={busy} onClick={() => add(true)}>{names ? "É outra pessoa" : others ? "Levar também" : "Levar mais"}</button>
            </div>
          </div>
        )}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {!taken && <button className="button" disabled={busy}>{busy ? "Colocando…" : "Colocar na lista"}</button>}
    </form>
  );
}
