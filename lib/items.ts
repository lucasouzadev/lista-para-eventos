export type Kind = "items" | "names";
export type Item = { id: string; person: string; name: string; link: string; mine: boolean };

/** Só endereços de site. Devolve "" quando não há link e null quando não serve. */
export function cleanLink(value: string): string | null {
  const s = value.trim();
  if (!s) return "";
  if (/\s/.test(s)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : null;
  } catch { return null; }
}
export type Group = { key: string; name: string; count: number; entries: Item[] };

const plain = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const NUMBER = "(?:\\d+(?:[.,]\\d+)?|uma?|dois|duas|tres|quatro|cinco|seis|meio|meia)";
const MEASURE = "(?:x|un|unidades?|kgs?|kilos?|quilos?|g|gr|gramas?|l|lts?|litros?|ml|duzias?)";
// Embalagem só some antes de "de", e nunca quando ela faz parte do nome (saco de lixo, caixa de som).
const PACKAGE = /^(?:pacotes?|pcts?|sacos?|sacolas?|caixas?|cx|fardos?|latas?|latinhas?|garrafas?|engradados?|potes?|bandejas?) de (?!(?:som|lixo|isopor|dormir|areia)\b)/;
const LEADING = new RegExp(`^${NUMBER} ?${MEASURE}?(?= ) `);
const TRAILING = new RegExp(` \\d+ ?${MEASURE}?$`);
const SMALL_WORDS = new Set(["de", "da", "do", "das", "dos", "e", "com", "para", "pra", "o", "a", "os", "as"]);
const ALIASES: Record<string, string> = { "coca cola": "coca", refri: "refrigerante", breja: "cerveja", cerva: "cerveja" };

function singular(w: string) {
  if (w.length > 3) {
    w = w.replace(/(?:oes|aes|aos)$/, "ao").replace(/ais$/, "al").replace(/eis$/, "el").replace(/ois$/, "ol").replace(/ns$/, "m");
    w = w.replace(/([^s])s$/, "$1");
  }
  // "talheres" e "talher" precisam terminar iguais.
  return w.length > 4 ? w.replace(/([rlz])e$/, "$1") : w;
}

/** Chave usada para saber se dois textos falam do mesmo item. */
export function itemKey(text: string, kind: Kind = "items") {
  const base = plain(text);
  if (!base) return text.trim();
  if (kind === "names") return base;
  // Decimal vira espaço em plain(); trata "1,5" antes.
  let s = plain(text.replace(/(\d)[.,](\d)/g, "$1$2"));
  s = s.replace(LEADING, "").replace(/^de /, "").replace(PACKAGE, "").replace(TRAILING, "");
  const words = s.split(" ").filter(w => !SMALL_WORDS.has(w)).map(singular).join(" ");
  return ALIASES[words] ?? (words || base);
}

const capital = (s: string) => s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1);

export function groupItems(items: Item[], kind: Kind = "items"): Group[] {
  const groups = new Map<string, Group>();
  for (const item of items) {
    const key = itemKey(item.name, kind);
    const g = groups.get(key) ?? { key, name: capital(item.name), count: 0, entries: [] };
    g.entries.push(item);
    g.count++;
    groups.set(key, g);
  }
  return [...groups.values()];
}

export function joinNames(people: string[]) {
  const seen = new Set<string>();
  const unique = people.filter(p => p && !seen.has(plain(p) || p) && seen.add(plain(p) || p));
  return unique.length < 2 ? unique.join("") : `${unique.slice(0, -1).join(", ")} e ${unique.at(-1)}`;
}

/** "Ana (2 carvões)" quando a pessoa escreveu diferente do nome do grupo. */
export const entryLabel = (g: Group, e: Item) => (plain(e.name) === plain(g.name) ? e.person : `${e.person} (${e.name})`);

export type Order = "old" | "new" | "az";

/** `ids` é a ordem de entrada na lista (a mais antiga primeiro). */
export function sortGroups(groups: Group[], order: Order, ids: string[]) {
  const at = new Map(ids.map((id, i) => [id, i]));
  const latest = (g: Group) => Math.max(...g.entries.map(e => at.get(e.id) ?? 0));
  if (order === "az") return [...groups].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  if (order === "new") return [...groups].sort((a, b) => latest(b) - latest(a));
  return groups;
}
