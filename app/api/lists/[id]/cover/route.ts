import { getCover, removeCover, setCover } from "@/lib/store";
import { BadRequest, device, fail, handle, ok } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };
const MAX = 500_000;

// O endereço leva a versão (?v=), então o navegador pode guardar a imagem.
export const GET = (_: Request, { params }: Ctx) =>
  handle(async () => {
    const data = await getCover((await params).id);
    return data
      ? new Response(new Uint8Array(data), { headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable" } })
      : fail(404, "Sem imagem.");
  });

export const PUT = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const me = device(req);
    if (Number(req.headers.get("content-length") ?? 0) > MAX) throw new BadRequest("A imagem ficou grande demais.");
    const data = Buffer.from(await req.arrayBuffer());
    if (data.length > MAX) throw new BadRequest("A imagem ficou grande demais.");
    if (data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) throw new BadRequest("Não consegui ler essa imagem.");
    return (await setCover((await params).id, data, me)) ? ok() : fail(403, "Só quem criou a lista pode trocar a imagem.");
  });

export const DELETE = (req: Request, { params }: Ctx) =>
  handle(async () => ((await removeCover((await params).id, device(req))) ? ok() : fail(403, "Só quem criou a lista pode tirar a imagem.")));
