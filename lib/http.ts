import { cleanLink, type Kind } from "./items.ts";
import type { Fields } from "./store.ts";

export class BadRequest extends Error {}

export function device(req: Request) {
  const d = req.headers.get("x-device") ?? "";
  if (!/^[A-Za-z0-9-]{16,64}$/.test(d)) throw new BadRequest("Não reconheci este aparelho. Recarregue a página.");
  return d;
}

export function text(value: unknown, max: number, missing?: string) {
  const s = typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim() : "";
  if (!s && missing) throw new BadRequest(missing);
  if (s.length > max) throw new BadRequest(`Use até ${max} letras.`);
  return s;
}

export function fields(b: Record<string, unknown>): Fields {
  const limit = b.limit === null || b.limit === undefined || b.limit === "" ? null : Number(b.limit);
  if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 300)) throw new BadRequest("O limite vai de 1 a 300.");
  return {
    title: text(b.title, 60, "Dê um nome para a lista."),
    description: text(b.description, 200),
    address: text(b.address, 200),
    limit,
    kind: b.kind === "names" ? "names" : "items",
  };
}

export function entry(b: Record<string, unknown>, kind: Kind) {
  const names = kind === "names";
  const link = cleanLink(text(b.link, 500));
  if (link === null) throw new BadRequest("Esse link não parece um site. Confira ou deixe em branco.");
  return {
    person: names ? "" : text(b.person, 40, "Escreva o seu nome."),
    name: text(b.name, 80, names ? "Escreva o nome." : "Escreva o item."),
    link,
  };
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object") throw new BadRequest("Pedido inválido.");
  return b;
}

export async function handle(run: () => Promise<Response>) {
  try {
    return await run();
  } catch (e) {
    if (e instanceof BadRequest) return fail(400, e.message);
    console.error(e);
    return fail(500, "Algo falhou aqui. Tente de novo.");
  }
}

export const ok = (data: unknown = {}) => Response.json(data, { headers: { "Cache-Control": "no-store" } });
export const fail = (status: number, error: string, more = {}) => Response.json({ error, ...more }, { status });
