import { entryLabel, type Group, type Kind } from "./items.ts";

export type Extra = { kind?: Kind; description?: string; address?: string; limit?: number | null };

/** Os dois abrem o app de mapas quando ele está instalado; sem ele, abrem o site. */
export function mapsLinks(address: string) {
  const q = encodeURIComponent(address);
  return { google: `https://www.google.com/maps/search/?api=1&query=${q}`, apple: `https://maps.apple.com/?q=${q}` };
}

export const countOf = (groups: Group[]) => groups.reduce((n, g) => n + g.count, 0);

export function totalLabel(groups: Group[], { kind = "items", limit = null }: Extra = {}) {
  const n = countOf(groups);
  if (limit) return `${n} de ${limit}`;
  return `${n} ${kind === "names" ? (n === 1 ? "nome" : "nomes") : n === 1 ? "item" : "itens"}`;
}

export function listText(title: string, groups: Group[], url: string, { kind = "items", description = "", address = "", limit = null }: Extra = {}) {
  const names = kind === "names";
  const lines = groups.map((g, i) => {
    const times = g.count > 1 ? ` (${g.count}x)` : "";
    return names ? `${i + 1}. ${g.name}${times}` : `• ${g.name}${times}: ${g.entries.map(e => entryLabel(g, e)).join(", ")}`;
  });
  const links = groups.flatMap(g => g.entries.filter(e => e.link).map(e => `${g.name}${names || !e.person ? "" : ` (${e.person})`}: ${e.link}`));
  return [
    [`*${title}*`, description, address && `📍 ${address}`].filter(Boolean).join("\n"),
    lines.join("\n") || "Ninguém colocou nada ainda.",
    limit ? totalLabel(groups, { limit }) : "",
    `Veja a lista e coloque ${names ? "o seu nome" : "o que você vai levar"}:\n${url}`,
    // Depois do link da lista: o WhatsApp monta a prévia com o primeiro endereço da mensagem.
    links.length > 0 && `Links:\n${links.join("\n")}`,
    address && `Como chegar:\n${mapsLinks(address).google}`,
  ].filter(Boolean).join("\n\n");
}

export function fileName(title: string, ext: string) {
  const slug = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  return `lista${slug ? `-${slug}` : ""}.${ext}`;
}
