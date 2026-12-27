"use client";
import { Copy, FileText, Image as ImageIcon, MessageSquareText } from "lucide-react";
import { useEffect, useState } from "react";
import type { Group } from "@/lib/items";
import type { List } from "@/lib/store";
import { listText } from "@/lib/text";
import { download, makeImage, makePdf } from "@/lib/files";
import { Dialog } from "./Dialog";

type Files = { image?: File; pdf?: File };

export function ShareSheet({ list, groups, onClose }: { list: List; groups: Group[]; onClose: () => void }) {
  const url = `${location.origin}/l/${list.id}`;
  const text = listText(list.title, groups, url, list);
  const [files, setFiles] = useState<Files>({});
  const [note, setNote] = useState("");

  // Prontos antes do toque: o iPhone só abre o share se ele for chamado na hora do toque.
  useEffect(() => {
    let live = true;
    const input = { ...list, groups, url };
    const failed = () => live && setNote("Não consegui preparar um dos arquivos. O texto continua funcionando.");
    makeImage(input).then(image => live && setFiles(f => ({ ...f, image })), failed);
    makePdf(input).then(pdf => live && setFiles(f => ({ ...f, pdf })), failed);
    return () => { live = false; };
    // Só ao abrir: a lista pode atualizar por trás sem trocar o arquivo no meio do toque.
    // eslint-disable-next-line
  }, []);

  async function copy(value: string, done: string) {
    try { await navigator.clipboard.writeText(value); setNote(done); } catch { setNote("Não consegui copiar. Copie o endereço da barra do navegador."); }
  }
  async function send(data: ShareData, fallback: () => unknown) {
    if (!navigator.share || (data.files && !navigator.canShare?.(data))) return fallback();
    try { await navigator.share(data); onClose(); } catch (e) { if ((e as Error).name !== "AbortError") fallback(); }
  }
  const sendFile = (file?: File) => file && send({ files: [file], text: `${list.title}\n${url}` }, () => {
    download(file); setNote("Arquivo baixado. O link da lista está dentro dele.");
  });

  return (
    <Dialog title="compartilhar" onClose={onClose}>
      <div className="options">
        <button type="button" onClick={() => send({ text }, () => copy(text, "Texto copiado. É só colar no WhatsApp."))}><b><MessageSquareText size={18} aria-hidden />Texto</b><span>a lista e o link na mensagem</span></button>
        <button type="button" disabled={!files.image} onClick={() => sendFile(files.image)}><b><ImageIcon size={18} aria-hidden />Imagem</b><span>{files.image ? "para ver direto na conversa" : "preparando…"}</span></button>
        <button type="button" disabled={!files.pdf} onClick={() => sendFile(files.pdf)}><b><FileText size={18} aria-hidden />Documento</b><span>{files.pdf ? "PDF, bom para imprimir" : "preparando…"}</span></button>
        <button type="button" onClick={() => copy(url, "Link copiado.")}><b><Copy size={18} aria-hidden />Copiar link</b><span>{url.replace(/^https?:\/\//, "")}</span></button>
      </div>
      <p role="status" className="note">{note}</p>
    </Dialog>
  );
}
