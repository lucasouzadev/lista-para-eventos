import { deleteList, getList, updateList } from "@/lib/store";
import { body, device, fail, fields, handle, ok } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const GET = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const list = await getList((await params).id, device(req));
    return list ? ok(list) : fail(404, "Esta lista não existe mais.");
  });

export const PATCH = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const done = await updateList((await params).id, fields(await body(req)), device(req));
    return done ? ok() : fail(403, "Só quem criou a lista pode editar.");
  });

export const DELETE = (req: Request, { params }: Ctx) =>
  handle(async () => ((await deleteList((await params).id, device(req))) ? ok() : fail(403, "Só quem criou a lista pode apagar.")));
