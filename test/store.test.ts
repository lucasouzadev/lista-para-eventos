import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { db, createList, updateList, deleteList, getList, addItem, removeItem, updateItem, setCover, getCover, removeCover, type Fields } from "../lib/store.ts";

before(async () => { await db().query(readFileSync("schema.sql", "utf8")); });
after(() => db().end());
const dono = "aparelho-dono-0001", ana = "aparelho-ana-00001", joao = "aparelho-joao-0001";

const f = (title: string, more: Partial<Fields> = {}): Fields => ({ title, description: "", address: "", limit: null, kind: "items", ...more });

test("cria lista com link difícil de adivinhar", async () => {
  const a = (await createList(f("Churrasco"), dono))!, b = await createList(f("Churrasco"), dono) as string;
  assert.notEqual(a, b); assert.match(a, /^[A-Za-z0-9]{12}$/);
  assert.equal((await getList(a, dono))!.owner, true);
  assert.equal((await getList(a, ana))!.owner, false);
  assert.equal(await getList("nao-existe-1", ana), null);
});
test("duplicado avisa quem leva e só entra se a pessoa confirmar", async () => {
  const id = await createList(f("Teste"), dono) as string;
  assert.equal((await addItem(id, joao, "João", "Carvão", false)).status, "added");
  const dup = await addItem(id, ana, "Ana", "2 carvões", false);
  assert.deepEqual(dup, { status: "duplicate", name: "Carvão", people: ["João"] });
  assert.equal((await getList(id, ana))!.items.length, 1);
  assert.equal((await addItem(id, ana, "Ana", "2 carvões", true)).status, "added");
  assert.equal((await getList(id, ana))!.items.length, 2);
});
test("duas pessoas ao mesmo tempo: só uma entra sem aviso", async () => {
  const id = await createList(f("Corrida"), dono) as string;
  const r = await Promise.all(Array.from({ length: 6 }, (_, i) => addItem(id, `aparelho-numero-${i}`, `P${i}`, "Gelo", false)));
  assert.equal(r.filter(x => x.status === "added").length, 1);
  assert.equal(r.filter(x => x.status === "duplicate").length, 5);
});
test("cada um remove o seu; quem criou remove qualquer um", async () => {
  const id = await createList(f("Remover"), dono) as string;
  await addItem(id, joao, "João", "Gelo", false); await addItem(id, ana, "Ana", "Sal", false);
  const items = (await getList(id, ana))!.items;
  assert.deepEqual(items.map(i => i.mine), [false, true]);
  assert.equal(await removeItem(id, items[0].id, ana), false);
  assert.equal(await removeItem(id, items[1].id, ana), true);
  assert.equal(await removeItem(id, items[0].id, dono), true);
  assert.equal((await getList(id, ana))!.items.length, 0);
});
test("a lista nunca expõe a identificação dos aparelhos", async () => {
  const id = await createList(f("Privado"), dono) as string; await addItem(id, joao, "João", "Gelo", false);
  const s = JSON.stringify(await getList(id, ana)); assert.ok(!s.includes("hash") && !s.includes(joao));
});
test("item em lista inexistente e lista cheia são recusados", async () => {
  assert.equal((await addItem("nao-existe-1", ana, "Ana", "Sal", false)).status, "missing");
  const id = await createList(f("Cheia"), dono) as string;
  await db().query("INSERT INTO items(list_id,person,name,item_key,author_hash) SELECT $1,'x','i'||g,'i'||g,'h' FROM generate_series(1,300) g", [id]);
  assert.equal((await addItem(id, ana, "Ana", "Sal", false)).status, "full");
});

test("listas do mesmo grupo aparecem juntas, com nome, descrição e limite próprios", async () => {
  const a = (await createList(f("Churrasco"), dono))!;
  const b = (await createList(f("Jogos", { description: "De tabuleiro", limit: 5 }), dono, a))!;
  const c = (await createList(f("Convidados", { kind: "names" }), dono, b))!;
  await addItem(b, ana, "Ana", "Uno", false);
  const l = (await getList(b, ana))!;
  assert.deepEqual([l.title, l.description, l.limit, l.kind], ["Jogos", "De tabuleiro", 5, "items"]);
  assert.deepEqual(l.lists, [{ id: a, title: "Churrasco", count: 0 }, { id: b, title: "Jogos", count: 1 }, { id: c, title: "Convidados", count: 0 }]);
});
test("só quem criou adiciona, edita ou apaga listas", async () => {
  const a = (await createList(f("Churrasco"), dono))!;
  assert.equal(await createList(f("Intruso"), ana, a), null);
  assert.equal(await updateList(a, f("Hackeada"), ana), false);
  assert.equal(await deleteList(a, ana), false);
  assert.equal(await updateList(a, f("Churras", { limit: 2, description: "Sábado" }), dono), true);
  const l = (await getList(a, dono))!; assert.deepEqual([l.title, l.limit, l.description], ["Churras", 2, "Sábado"]);
  assert.equal(await deleteList(a, dono), true); assert.equal(await getList(a, dono), null);
});
test("limite da lista é respeitado mesmo com todo mundo entrando junto", async () => {
  const id = (await createList(f("Vagas", { limit: 3 }), dono))!;
  const r = await Promise.all(Array.from({ length: 8 }, (_, i) => addItem(id, `aparelho-numero-${i}`, `P${i}`, `coisa${i}`, false)));
  assert.equal(r.filter(x => x.status === "added").length, 3); assert.equal(r.filter(x => x.status === "full").length, 5);
});
test("lista de nomes não confunde Marco com Marcos, mas reconhece nome repetido", async () => {
  const id = (await createList(f("Convidados", { kind: "names" }), dono))!;
  assert.equal((await addItem(id, ana, "", "Marcos", false)).status, "added");
  assert.equal((await addItem(id, ana, "", "Marco", false)).status, "added");
  assert.equal((await addItem(id, joao, "", " MARCOS ", false)).status, "duplicate");
});
test("endereço é salvo na criação, editado pelo criador e o banco antigo ganha a coluna", async () => {
  await db().query("ALTER TABLE lists DROP COLUMN IF EXISTS address");
  await db().query(readFileSync("schema.sql", "utf8"));
  const id = (await createList(f("Churrasco", { address: "Rua A, 1" }), dono))!;
  assert.equal((await getList(id, ana))!.address, "Rua A, 1");
  await updateList(id, f("Churrasco", { address: "Rua B, 2" }), dono);
  assert.equal((await getList(id, ana))!.address, "Rua B, 2");
});
test("o link do item é guardado e banco antigo ganha a coluna", async () => {
  await db().query("ALTER TABLE items DROP COLUMN IF EXISTS link");
  await db().query(readFileSync("schema.sql", "utf8"));
  const id = (await createList(f("Links"), dono))!;
  await addItem(id, ana, "Ana", "Uno", false, "https://loja.com/uno");
  await addItem(id, joao, "João", "Gelo", false);
  assert.deepEqual((await getList(id, ana))!.items.map(i => i.link), ["https://loja.com/uno", ""]);
});
test("editar item: autor ou criador, com aviso de repetido e sem brigar consigo mesmo", async () => {
  const id = (await createList(f("Editar"), dono))!;
  await addItem(id, ana, "Ana", "Gelo", false); await addItem(id, joao, "João", "Sal", false);
  const [gelo, sal] = (await getList(id, dono))!.items;
  assert.equal((await updateItem(id, gelo.id, joao, "João", "Carvão", "", false)).status, "forbidden");
  assert.equal((await updateItem(id, gelo.id, ana, "Ana", "2 gelos", "", false)).status, "saved");
  assert.equal((await updateItem(id, sal.id, joao, "João", "gelo", "", false)).status, "duplicate");
  assert.equal((await updateItem(id, sal.id, joao, "João", "gelo", "", true)).status, "saved");
  assert.equal((await updateItem(id, sal.id, dono, "Juca", "Pão", "https://x.y/", false)).status, "saved");
  const after = (await getList(id, ana))!.items;
  assert.deepEqual(after.map(i => [i.person, i.name, i.link]), [["Ana", "2 gelos", ""], ["Juca", "Pão", "https://x.y/"]]);
  assert.deepEqual(after.map(i => i.mine), [true, false], "editar não muda o dono do item");
});
test("capa: só o criador coloca e tira; some junto com a lista", async () => {
  const id = (await createList(f("Capa"), dono))!, jpg = Buffer.from([0xff, 0xd8, 0xff, 1]);
  assert.equal((await getList(id, ana))!.cover, null);
  assert.equal(await setCover(id, jpg, ana), false);
  assert.equal(await setCover(id, jpg, dono), true);
  assert.ok((await getList(id, ana))!.cover); assert.deepEqual(await getCover(id), jpg);
  assert.equal(await removeCover(id, ana), false);
  assert.equal(await removeCover(id, dono), true); assert.equal(await getCover(id), null);
  await setCover(id, jpg, dono); await deleteList(id, dono); assert.equal(await getCover(id), null);
});
