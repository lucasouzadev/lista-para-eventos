import { cleanLink } from "@/lib/items";
import { addItem, getList } from "@/lib/store";
import { body, device, fail, handle, ok, text } from "@/lib/http";

export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const { id } = await params;
    const me = device(req), b = await body(req);
    const list = await getList(id, me);
    if (!list) return fail(404, "Esta lista não existe mais.");
    const names = list.kind === "names";
    const person = names ? "" : text(b.person, 40, "Escreva o seu nome.");
    const name = text(b.name, 80, names ? "Escreva o nome." : "Escreva o item.");
    const link = cleanLink(text(b.link, 500));
    if (link === null) return fail(400, "Esse link não parece um site. Confira ou deixe em branco.");
    const r = await addItem(id, me, person, name, b.force === true, link);
    if (r.status === "missing") return fail(404, "Esta lista não existe mais.");
    if (r.status === "full") return fail(409, "A lista já está cheia.", r);
    if (r.status === "duplicate") return fail(409, "Já está na lista.", r);
    return ok();
  });
