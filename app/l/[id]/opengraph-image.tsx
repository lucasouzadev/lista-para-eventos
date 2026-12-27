import { card } from "@/lib/og";
import { getList } from "@/lib/store";

export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "O que já está na lista";
export default async ({ params }: { params: Promise<{ id: string }> }) => card(await getList((await params).id, ""));
