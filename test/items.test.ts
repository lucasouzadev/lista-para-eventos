import { test } from "node:test";
import assert from "node:assert/strict";
import { itemKey, groupItems, joinNames, cleanLink, sortGroups, type Order } from "../lib/items.ts";
import { listText, fileName, totalLabel, mapsLinks } from "../lib/text.ts";

const same = (...names: string[]) => {
  const keys = names.map(n => itemKey(n));
  assert.ok(keys[0], names[0]);
  assert.equal(new Set(keys).size, 1, JSON.stringify(names.map((n, i) => [n, keys[i]])));
};
const differ = (a: string, b: string) => assert.notEqual(itemKey(a), itemKey(b), `${a} / ${b}`);

test("acento, caixa, espaço e pontuação não criam item novo", () => same("Carvão", "carvao", "  CARVÃO! ", "carvão 🔥"));
test("quantidade e unidade não criam item novo", () => {
  same("carvão", "2 carvões", "2x carvão", "3kg de carvão", "1,5 kg carvão", "pacote de carvão", "2 sacos de carvão", "um carvão", "carvão 5kg", "carvão (2)");
  same("coca", "Coca-Cola", "2 litros de coca", "coca cola 2L");
});
test("plural e singular são o mesmo item", () => {
  same("pão", "pães"); same("limão", "limões"); same("guardanapo", "guardanapos"); same("talher", "talheres");
  same("papel toalha", "papéis toalha"); same("copo descartável", "copos descartáveis"); same("arroz", "arroz"); same("doce", "doces");
  same("pão de alho", "pães de alho"); same("cadeira", "2 cadeiras");
});
test("itens diferentes continuam diferentes", () => {
  differ("pão", "pão de alho"); differ("gelo", "saco de lixo"); differ("caixa de som", "som ambiente"); differ("lixo", "saco de lixo");
  differ("coca zero", "coca"); differ("sal grosso", "sal"); differ("copo", "corpo");
  same("caixa de som", "2 caixas de som");
});
test("nome feito só de número ou emoji ainda gera chave", () => { assert.ok(itemKey("51")); assert.ok(itemKey("🍺")); differ("🍺", "🍷"); });

const it = (person: string, name: string, id = person + name) => ({ id, person, name, link: "", mine: false });
test("agrupa repetidos, conta e mostra quem leva", () => {
  const g = groupItems([it("João", "Carvão"), it("Bia", "gelo"), it("Ana", "2 carvões")]);
  assert.deepEqual(g.map(x => [x.name, x.count, x.entries.map(e => e.person)]), [["Carvão", 2, ["João", "Ana"]], ["Gelo", 1, ["Bia"]]]);
});
test("junta nomes em português sem repetir", () => {
  assert.equal(joinNames(["João"]), "João");
  assert.equal(joinNames(["João", "Ana", "joão"]), "João e Ana");
  assert.equal(joinNames(["João", "Ana", "Bia"]), "João, Ana e Bia");
});
test("texto do WhatsApp tem título, contagem, nomes e link uma única vez", () => {
  const t = listText("Churrasco", groupItems([it("João", "Carvão"), it("Ana", "2 carvões"), it("Bia", "gelo")]), "https://x.y/l/abc");
  assert.equal(t, "*Churrasco*\n\n• Carvão (2x): João, Ana (2 carvões)\n• Gelo: Bia\n\nVeja a lista e coloque o que você vai levar:\nhttps://x.y/l/abc");
});
test("lista vazia convida em vez de mostrar nada", () => assert.match(listText("Festa", [], "https://x.y"), /Ninguém colocou nada ainda/));
test("nome de arquivo seguro", () => { assert.equal(fileName("Churrasco do João / 2026!", "pdf"), "lista-churrasco-do-joao-2026.pdf"); assert.equal(fileName("🍖", "png"), "lista.png"); });

test("lista de nomes no WhatsApp sai numerada, com descrição", () => assert.equal(
  listText("Convidados", groupItems([it("", "ana"), it("", "Marcos")], "names"), "https://x.y/l/abc", { kind: "names", description: "Até sexta", limit: 10 }),
  "*Convidados*\nAté sexta\n\n1. Ana\n2. Marcos\n\n2 de 10\n\nVeja a lista e coloque o seu nome:\nhttps://x.y/l/abc"));
test("contagem no singular e no plural", () => {
  assert.equal(totalLabel(groupItems([it("Ana", "gelo")])), "1 item"); assert.equal(totalLabel([]), "0 itens");
  assert.equal(totalLabel(groupItems([it("", "Ana")], "names"), { kind: "names" }), "1 nome"); assert.equal(totalLabel([], { limit: 5 }), "0 de 5");
});

test("endereço vira link do Google Maps e do Apple Maps", () => assert.deepEqual(mapsLinks("Rua das Flores, 10 & fundos #2"), {
  google: "https://www.google.com/maps/search/?api=1&query=Rua%20das%20Flores%2C%2010%20%26%20fundos%20%232",
  apple: "https://maps.apple.com/?q=Rua%20das%20Flores%2C%2010%20%26%20fundos%20%232",
}));
test("texto leva o endereço, com o mapa depois do link da lista para a prévia continuar sendo a lista", () => {
  const t = listText("Churrasco", [], "https://x.y/l/abc", { address: "Rua A, 1" });
  assert.match(t, /^\*Churrasco\*\n📍 Rua A, 1\n/);
  assert.ok(t.endsWith(`https://x.y/l/abc\n\nComo chegar:\n${mapsLinks("Rua A, 1").google}`));
});

test("link: completa o https e recusa o que não for site", () => {
  assert.equal(cleanLink(" mercado.com/carvao "), "https://mercado.com/carvao");
  assert.equal(cleanLink("http://x.y/a?b=1"), "http://x.y/a?b=1");
  assert.equal(cleanLink(""), "");
  for (const bad of ["javascript:alert(1)", "data:text/html,oi", "arroz com feijão", "semponto"]) assert.equal(cleanLink(bad), null, bad);
});
test("links dos itens vão depois do link da lista, para a prévia continuar sendo a lista", () => {
  const t = listText("Churrasco", groupItems([{ ...it("João", "Carvão"), link: "https://loja.com/c" }]), "https://x.y/l/abc");
  assert.ok(t.indexOf("https://x.y/l/abc") < t.indexOf("https://loja.com/c"));
  assert.match(t, /Links:\nCarvão \(João\): https:\/\/loja\.com\/c/);
});

test("filtro: mais antigos, mais recentes e A–Z", () => {
  const g = groupItems([it("a", "Gelo"), it("b", "Água"), it("c", "Carvão"), it("d", "gelo")]);
  const names = (o: Order) => sortGroups(g, o, ["aGelo", "bÁgua", "cCarvão", "dgelo"]).map(x => x.name);
  assert.deepEqual(names("old"), ["Gelo", "Água", "Carvão"]);
  assert.deepEqual(names("new"), ["Gelo", "Carvão", "Água"]);
  assert.deepEqual(names("az"), ["Água", "Carvão", "Gelo"]);
});
