import { createHash, randomInt } from "node:crypto";
import pg from "pg";
import { itemKey, type Item, type Kind } from "./items.ts";

export const MAX_ITEMS = 300;
const MAX_LISTS = 20;
// Só letras e números: "-" ou "_" no fim podem ficar fora do link no WhatsApp.
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

export type Fields = { title: string; description: string; address: string; limit: number | null; kind: Kind };
export type List = Fields & { id: string; owner: boolean; items: Item[]; lists: { id: string; title: string; count: number }[] };
export type AddResult = { status: "added" | "missing" | "full" } | { status: "duplicate"; name: string; people: string[] };

let pool: pg.Pool | undefined;
export function db() {
  return (pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000 }));
}

// O aparelho guarda um código aleatório; o banco só conhece o hash dele.
const hash = (device: string) => createHash("sha256").update(device).digest("hex");

async function transaction<T>(run: (c: pg.PoolClient) => Promise<T>) {
  const c = await db().connect();
  try {
    await c.query("BEGIN");
    const result = await run(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/** Cria uma lista. Com `sibling`, ela entra no mesmo link; só quem criou o grupo pode. */
export async function createList(f: Fields, device: string, sibling?: string) {
  const id = Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  let group = id;
  if (sibling) {
    const { rows } = await db().query(
      "SELECT group_id, (SELECT count(*)::int FROM lists g WHERE g.group_id = l.group_id) AS n FROM lists l WHERE id = $1 AND owner_hash = $2",
      [sibling, hash(device)],
    );
    if (!rows[0] || rows[0].n >= MAX_LISTS) return null;
    group = rows[0].group_id;
  }
  await db().query(
    "INSERT INTO lists (id, group_id, title, description, address, max_items, kind, owner_hash) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
    [id, group, f.title, f.description, f.address, f.limit, f.kind, hash(device)],
  );
  return id;
}

/** O tipo (itens ou nomes) não muda depois de criado: os itens já foram gravados com ele. */
export async function updateList(id: string, f: Omit<Fields, "kind">, device: string) {
  const r = await db().query("UPDATE lists SET title = $1, description = $2, address = $3, max_items = $4 WHERE id = $5 AND owner_hash = $6", [
    f.title, f.description, f.address, f.limit, id, hash(device),
  ]);
  return r.rowCount === 1;
}

export async function deleteList(id: string, device: string) {
  return (await db().query("DELETE FROM lists WHERE id = $1 AND owner_hash = $2", [id, hash(device)])).rowCount === 1;
}

export async function getList(id: string, device: string): Promise<List | null> {
  const { rows } = await db().query("SELECT * FROM lists WHERE id = $1", [id]);
  const l = rows[0];
  if (!l) return null;
  const me = hash(device);
  const [items, lists] = await Promise.all([
    db().query("SELECT id, person, name, link, author_hash = $2 AS mine FROM items WHERE list_id = $1 ORDER BY created_at, id", [id, me]),
    db().query(
      "SELECT id, title, (SELECT count(*)::int FROM items WHERE list_id = l.id) AS count FROM lists l WHERE group_id = $1 ORDER BY created_at, id",
      [l.group_id],
    ),
  ]);
  return {
    id, title: l.title, description: l.description, address: l.address, limit: l.max_items, kind: l.kind,
    owner: l.owner_hash === me, items: items.rows, lists: lists.rows,
  };
}

export function addItem(listId: string, device: string, person: string, name: string, force: boolean, link = ""): Promise<AddResult> {
  return transaction(async c => {
    // Trava a lista: duas pessoas ao mesmo tempo não furam o aviso nem o limite.
    const { rows } = await c.query("SELECT kind, max_items FROM lists WHERE id = $1 FOR UPDATE", [listId]);
    if (!rows[0]) return { status: "missing" };
    const { rows: [{ n }] } = await c.query("SELECT count(*)::int AS n FROM items WHERE list_id = $1", [listId]);
    if (n >= (rows[0].max_items ?? MAX_ITEMS)) return { status: "full" };
    const key = itemKey(name, rows[0].kind);
    if (!force) {
      const dup = await c.query("SELECT person, name FROM items WHERE list_id = $1 AND item_key = $2 ORDER BY created_at, id", [listId, key]);
      if (dup.rows[0]) return { status: "duplicate", name: dup.rows[0].name, people: dup.rows.map(r => r.person) };
    }
    await c.query("INSERT INTO items (list_id, person, name, item_key, author_hash, link) VALUES ($1, $2, $3, $4, $5, $6)", [
      listId, person, name, key, hash(device), link,
    ]);
    return { status: "added" };
  });
}

export async function removeItem(listId: string, itemId: string, device: string) {
  const r = await db().query(
    "DELETE FROM items i USING lists l WHERE i.id = $1 AND i.list_id = $2 AND l.id = i.list_id AND (i.author_hash = $3 OR l.owner_hash = $3)",
    [itemId, listId, hash(device)],
  );
  return r.rowCount === 1;
}
