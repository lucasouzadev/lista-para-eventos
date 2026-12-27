import { createList } from "@/lib/store";
import { body, device, fail, fields, handle, ok } from "@/lib/http";

export const POST = (req: Request) =>
  handle(async () => {
    const me = device(req), b = await body(req);
    const id = await createList(fields(b), me, typeof b.sibling === "string" ? b.sibling : undefined);
    return id ? ok({ id }) : fail(403, "Só quem criou pode adicionar listas, até 20 por link.");
  });
