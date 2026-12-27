"use client";
import type { Order } from "./items.ts";
export type Recent = { id: string; title: string };

let memory: Record<string, string> = {};
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return memory[k] ?? null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { memory[k] = v; } };

/** Código aleatório deste navegador: é ele que diz o que é "seu", sem senha. */
function deviceId() {
  let id = read("device");
  if (!id) write("device", (id = crypto.randomUUID()));
  return id;
}

export const savedName = () => read("name") ?? "";
export const saveName = (n: string) => write("name", n);
export const savedOrder = (): Order => { const o = read("order"); return o === "new" || o === "az" ? o : "old"; };
export const saveOrder = (o: Order) => write("order", o);
export function recents(): Recent[] { try { return JSON.parse(read("recents") ?? "[]"); } catch { return []; } }
export const forget = (ids: string[]) => write("recents", JSON.stringify(recents().filter(r => !ids.includes(r.id))));
export function remember(r: Recent, group: string[]) {
  write("recents", JSON.stringify([r, ...recents().filter(x => !group.includes(x.id))].slice(0, 12)));
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public reason?: string) { super(message); }
}
export async function api<T = unknown>(method: string, path: string, data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/lists${path}`, {
      method,
      headers: { "x-device": deviceId(), "Content-Type": data instanceof Blob ? data.type : "application/json" },
      body: data instanceof Blob ? data : data ? JSON.stringify(data) : undefined,
    });
  } catch { throw new ApiError("Sem conexão. Confira a internet e tente de novo.", 0); }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error ?? "Algo falhou aqui. Tente de novo.", res.status, json.status);
  return json;
}
