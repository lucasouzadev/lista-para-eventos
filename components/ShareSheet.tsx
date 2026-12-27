"use client";
import { Check, Copy, FileText, Image as ImageIcon, MessageSquareText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Group } from "@/lib/items";
import type { List } from "@/lib/store";
import { listText } from "@/lib/text";
import { download, makeImage, makePdf } from "@/lib/files";
import { Dialog } from "./Dialog";

type Files = { image?: File; pdf?: File };
type Key = "text" | "image" | "pdf" | "link";

export function ShareSheet({ list, groups, onClose }: { list: List; groups: Group[]; onClose: () => void }) {
  const url = `${location.origin}/l/${list.id}`;
  const text = listText(list.title, groups, url, list);
  const [files, setFiles] = useState<Files>({});
  const [note, setNote] = useState(""); // só para o que deu errado
  const [done, setDone] = useState<{ key: Key; label: string } | null>(null);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 2000);
    return () => clearTimeout(timer);
  }, [done]);
  // Fechou a folha antes: não mexe na próxima.
  useEffect(() => () => clearTimeout(closing.current), []);
  const mark = (key: Key, label: string) => { setNote(""); setDone({ key, label }); };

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

  async function copy(value: string, key: Key) {
    try { await navigator.clipboard.writeText(value); mark(key, "Copiado"); } catch { setNote("Não consegui copiar. Copie o endereço da barra do navegador."); }
  }
  async function send(key: Key, data: ShareData, fallback: () => unknown) {
    if (!navigator.share || (data.files && !navigator.canShare?.(data))) return fallback();
    try {
      await navigator.share(data);
      mark(key, "Enviado");
      closing.current = setTimeout(onClose, 900); // dá tempo de ver o ✓
    } catch (e) { if ((e as Error).name !== "AbortError") fallback(); }
  }
  const sendFile = (key: Key, file?: File) => file && send(key, { files: [file], text: `${list.title}\n${url}` }, () => { download(file); mark(key, "Baixado"); });

  const option = (key: Key, Icon: typeof Copy, title: string, hint: string, onClick: () => void, disabled = false) => {
    const ok = done?.key === key;
    return (
      <button type="button" disabled={disabled} data-done={ok ? "" : undefined} onClick={onClick}>
        <b>{ok ? <Check size={18} aria-hidden /> : <Icon size={18} aria-hidden />}{ok ? done.label : title}</b><span>{hint}</span>
      </button>
    );
  };

  return (
    <Dialog title="compartilhar" onClose={onClose}>
      <div className="options">
        {option("text", MessageSquareText, "Texto", "a lista e o link na mensagem", () => send("text", { text }, () => copy(text, "text")))}
        {option("image", ImageIcon, "Imagem", files.image ? "para ver direto na conversa" : "preparando…", () => sendFile("image", files.image), !files.image)}
        {option("pdf", FileText, "Documento", files.pdf ? "PDF, bom para imprimir" : "preparando…", () => sendFile("pdf", files.pdf), !files.pdf)}
        {option("link", Copy, "Copiar link", url.replace(/^https?:\/\//, ""), () => copy(url, "link"))}
      </div>
      <p role="status" className="sr">{done?.label}</p>
      <p role="alert" className="note">{note}</p>
    </Dialog>
  );
}
