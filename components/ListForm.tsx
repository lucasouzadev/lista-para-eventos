"use client";
import { useState } from "react";
import type { Fields } from "@/lib/store";

type Props = { initial?: Fields; address?: string; action: string; placeholder: string; onSave: (f: Fields) => Promise<void> };

/** O mesmo formulário cria e edita. O tipo só é escolhido na criação. */
export function ListForm({ initial, address = initial?.address, action, placeholder, onSave }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try {
      await onSave({
        title: String(d.get("title")), description: String(d.get("description")), address: String(d.get("address")),
        limit: d.get("limit") ? Number(d.get("limit")) : null, kind: d.get("kind") === "names" ? "names" : "items",
      });
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  const options = (
    <>
        <label>Descrição <span className="muted">(opcional)</span>
          <input name="description" maxLength={200} defaultValue={initial?.description} placeholder="Sábado, 14h, na casa do João" autoComplete="off" />
        </label>
        <label>Endereço <span className="muted">(opcional)</span>
          <input name="address" maxLength={200} defaultValue={address} placeholder="Rua, número, bairro, cidade" autoComplete="street-address" />
        </label>
        {!initial && (
          <fieldset>
            <legend>Cada pessoa escreve</legend>
            <label className="choice"><input type="radio" name="kind" value="items" defaultChecked /><span>Nome e item</span></label>
            <label className="choice"><input type="radio" name="kind" value="names" /><span>Só o nome</span></label>
          </fieldset>
        )}
        <label>Limite <span className="muted">(opcional)</span>
          <input name="limit" type="number" inputMode="numeric" min={1} max={300} defaultValue={initial?.limit ?? ""} placeholder="Sem limite" />
        </label>
    </>
  );
  return (
    <form className="fields" onSubmit={submit}>
      <label>Nome da lista
        <input name="title" required maxLength={60} defaultValue={initial?.title} placeholder={placeholder} autoComplete="off" />
      </label>
      {initial ? options : <details><summary>Mais opções</summary><div className="fields">{options}</div></details>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="button" disabled={busy}>{busy ? "Salvando…" : action}</button>
    </form>
  );
}
