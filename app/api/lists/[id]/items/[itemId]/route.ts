import { getList, removeItem, updateItem } from "@/lib/store";
import { body, device, entry, fail, handle, ok } from "@/lib/http";

type Ctx = { params: Promise<{ id: string; itemId: string }> };
const uuid = /^[0-9a-f-]{36}$/;

export const PATCH = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const { id, itemId } = await params;
    const me = device(req), b = await body(req);
    const list = await getList(id, me);
    if (!list || !uuid.test(itemId)) return fail(404, "Este item não existe mais.");
    const { person, name, link } = entry(b, list.kind);
    const r = await updateItem(id, itemId, me, person, name, link, b.force === true);
    if (r.status === "missing") return fail(404, "Este item não existe mais.");
    if (r.status === "forbidden") return fail(403, "Você só pode editar o que você colocou.");
    if (r.status === "duplicate") return fail(409, "Já está na lista.", r);
    return ok();
  });

export const DELETE = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const { id, itemId } = await params;
    return uuid.test(itemId) && (await removeItem(id, itemId, device(req))) ? ok() : fail(403, "Você só pode tirar o que você colocou.");
  });
