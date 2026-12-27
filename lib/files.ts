"use client";
import { entryLabel, type Group } from "./items.ts";
import { fileName, mapsLinks, totalLabel, type Extra } from "./text.ts";

type Input = Extra & { title: string; groups: Group[]; url: string };

const people = (g: Group) => g.entries.map(e => entryLabel(g, e)).join(", ");
const IMAGE_ROWS = 60;

export async function makeImage(i: Input) {
  const W = 1080, P = 72, font = (w: number, s: number) => `${w} ${s}px "Inter Variable", system-ui, sans-serif`;
  await Promise.all([400, 700].map(w => document.fonts.load(font(w, 40)))).catch(() => {});
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  const wrap = (text: string, f: string, width: number) => {
    c.font = f;
    const lines: string[] = [""];
    for (let word of text.split(" ")) {
      const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (c.measureText(next).width <= width) { lines[lines.length - 1] = next; continue; }
      if (lines.at(-1)) lines.push("");
      while (c.measureText(word).width > width) {
        let n = word.length;
        while (n > 1 && c.measureText(word.slice(0, n)).width > width) n--;
        lines[lines.length - 1] = word.slice(0, n); lines.push(""); word = word.slice(n);
      }
      lines[lines.length - 1] = word;
    }
    return lines;
  };
  const draw = () => {
    let y = P;
    const put = (text: string, w: number, s: number, color: string, width = W - 2 * P) => {
      for (const line of wrap(text, font(w, s), width)) { c.fillStyle = color; c.fillText(line, P, y + s); y += s * 1.3; }
    };
    put(i.title, 700, 76, "#f5f3ee");
    if (i.description) { y += 8; put(i.description, 400, 36, "#b3afa6"); }
    if (i.address) { y += 8; put(i.address, 400, 36, "#f5f3ee"); }
    y += 12; put(totalLabel(i.groups, i), 400, 36, "#b3afa6"); y += 28;
    if (!i.groups.length) put("Ninguém colocou nada ainda.", 400, 42, "#f5f3ee");
    for (const g of i.groups.slice(0, IMAGE_ROWS)) {
      c.fillStyle = "#3d3b37"; c.fillRect(P, y, W - 2 * P, 2); y += 22;
      if (g.count > 1) { c.font = font(700, 44); c.fillStyle = "#ff9a5c"; c.textAlign = "right"; c.fillText(`${g.count}x`, W - P, y + 46); c.textAlign = "left"; }
      put(g.name, 700, 46, "#f5f3ee", W - 2 * P - 110);
      if (i.kind !== "names") put(people(g), 400, 34, "#b3afa6");
      y += 20;
    }
    if (i.groups.length > IMAGE_ROWS) { y += 12; put(`e mais ${i.groups.length - IMAGE_ROWS} no site`, 700, 36, "#ff9a5c"); }
    y += 36; put(i.url.replace(/^https?:\/\//, ""), 400, 34, "#ff9a5c");
    return Math.ceil(y + P);
  };
  canvas.width = W; canvas.height = draw(); // primeira passada só mede a altura
  c.fillStyle = "#1e1d1b"; c.fillRect(0, 0, W, canvas.height); draw();
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("canvas");
  return new File([blob], fileName(i.title, "png"), { type: "image/png" });
}

export async function makePdf(i: Input) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  // As fontes padrão do PDF não têm emoji.
  const clean = (s: string) => s.replace(/[^\u0020-\u00ff]/g, "").replace(/ +/g, " ").trim() || "(emoji)";
  const P = 20, W = 170;
  let y = 24;
  const put = (s: string, size: number, style: "normal" | "bold", gray: number, width = W) => {
    doc.setFont("helvetica", style).setFontSize(size).setTextColor(gray);
    for (const line of doc.splitTextToSize(clean(s), width) as string[]) { doc.text(line, P, y); y += size * 0.45; }
  };
  put(i.title, 24, "bold", 25);
  if (i.description) { y += 1; put(i.description, 11, "normal", 90); }
  if (i.address) {
    y += 1; put(i.address, 11, "normal", 25);
    const maps = mapsLinks(i.address);
    doc.setTextColor(180, 80, 20);
    doc.textWithLink("Google Maps", P, y, { url: maps.google });
    doc.textWithLink("Apple Maps", P + 30, y, { url: maps.apple });
    y += 6;
  }
  y += 1; put(totalLabel(i.groups, i), 11, "normal", 90); y += 3;
  if (!i.groups.length) put("Ninguém colocou nada ainda.", 13, "normal", 25);
  for (const g of i.groups) {
    const extra = i.kind === "names" ? 0 : (doc.setFont("helvetica", "normal").setFontSize(11), doc.splitTextToSize(clean(people(g)), W).length * 5);
    if (y + 12 + extra > 280) { doc.addPage(); y = 24; }
    doc.setDrawColor(215).line(P, y - 3, P + W, y - 3); y += 4;
    if (g.count > 1) { doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(180, 80, 20); doc.text(`${g.count}x`, P + W, y, { align: "right" }); }
    put(g.name, 13, "bold", 25, W - 18);
    if (i.kind !== "names") put(people(g), 11, "normal", 90);
    for (const e of g.entries.filter(e => e.link)) {
      if (y > 280) { doc.addPage(); y = 24; }
      doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(180, 80, 20);
      doc.textWithLink(clean(e.person ? `Abrir link de ${e.person}` : "Abrir link"), P, y, { url: e.link });
      y += 5;
    }
    y += 2;
  }
  if (y > 270) { doc.addPage(); y = 24; }
  y += 6; doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(180, 80, 20).textWithLink(i.url, P, y, { url: i.url });
  return new File([doc.output("blob")], fileName(i.title, "pdf"), { type: "application/pdf" });
}

export function download(file: File) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
