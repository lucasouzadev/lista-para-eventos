import { addItem, getList } from "@/lib/store";
import { body, device, entry, fail, handle, ok } from "@/lib/http";

export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const { id } = await params;
    const me = device(req), b = await body(req);
    const list = await getList(id, me);
    if (!list) return fail(404, "Esta lista não existe mais.");
    const { person, name, link } = entry(b, list.kind);
    const r = await addItem(id, me, person, name, b.force === true, link);
    if (r.status === "missing") return fail(404, "Esta lista não existe mais.");
    if (r.status === "full") return fail(409, "A lista já está cheia.", r);
    if (r.status === "duplicate") return fail(409, "Já está na lista.", r);
    return ok();
  });
