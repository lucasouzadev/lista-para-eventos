import { removeItem } from "@/lib/store";
import { device, fail, handle, ok } from "@/lib/http";

export const DELETE = (req: Request, { params }: { params: Promise<{ id: string; itemId: string }> }) =>
  handle(async () => {
    const { id, itemId } = await params;
    const valid = /^[0-9a-f-]{36}$/.test(itemId);
    return valid && (await removeItem(id, itemId, device(req))) ? ok() : fail(403, "Você só pode tirar o que você colocou.");
  });
