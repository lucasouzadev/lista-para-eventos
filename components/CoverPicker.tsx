"use client";
import { ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client";
import { shrink } from "@/lib/cover";

export function CoverPicker({ id, has, refresh }: { id: string; has: boolean; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(job: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await job(); await refresh(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="cover-picker">
      <label className="button quiet">
        <ImagePlus size={20} aria-hidden />{busy ? "Enviando…" : has ? "Trocar imagem" : "Adicionar imagem"}
        <input type="file" accept="image/*" className="hidden-file" disabled={busy}
          onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) run(async () => api("PUT", `/${id}/cover`, await shrink(file))); }} />
      </label>
      {has && <button type="button" className="link danger" disabled={busy} onClick={() => run(() => api("DELETE", `/${id}/cover`))}><Trash2 size={18} aria-hidden />Tirar imagem</button>}
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}
