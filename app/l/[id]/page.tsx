import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getList } from "@/lib/store";
import { ListView } from "@/components/ListView";

type Props = { params: Promise<{ id: string }> };
const load = cache((id: string) => getList(id, ""));

// Título e descrição aparecem na prévia do link no WhatsApp.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const list = await load((await params).id);
  if (!list) return { title: "Lista não encontrada" };
  const description = list.description || (list.kind === "names" ? "Abra e coloque o seu nome." : "Abra e coloque o que você vai levar.");
  return { title: list.title, description, openGraph: { title: list.title, description, locale: "pt_BR", siteName: "lista", type: "website" } };
}

export default async function Page({ params }: Props) {
  const list = await load((await params).id);
  if (!list) notFound();
  return <ListView key={list.id} initial={list} />;
}
