// Fluxo completo em tela de celular. Precisa do site no ar em BASE_URL.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000", SHOTS = process.env.SHOTS;
let browser: Browser; const problems: string[] = [];
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] }); if (SHOTS) mkdirSync(SHOTS, { recursive: true }); });
after(() => browser.close());

async function phone(width = 390) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: "pt-BR", acceptDownloads: true });
  // Simula o share do celular e guarda o que foi enviado.
  await ctx.addInitScript(() => {
    const w = window as any; w.shared = [];
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    Object.defineProperty(navigator, "share", { configurable: true, value: async (d: any) => {
      const f = d.files?.[0]; let b64 = "";
      if (f) { const a = new Uint8Array(await f.arrayBuffer()); for (const x of a) b64 += String.fromCharCode(x); b64 = btoa(b64); }
      w.shared.push({ active: (navigator as any).userActivation.isActive, text: d.text, type: f?.type, name: f?.name, b64 });
    } });
  });
  const p = await ctx.newPage();
  p.on("pageerror", e => problems.push(`erro: ${e.message}`));
  p.on("console", m => { if (m.type() === "error" && !/409|403|404/.test(m.text())) problems.push(m.text()); });
  p.on("dialog", d => d.accept());
  return p;
}
const shot = async (p: Page, n: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.png` }); };
const add = async (p: Page, person: string | null, item: string) => {
  if (person) await p.getByLabel("Seu nome").fill(person);
  await p.getByLabel(person === null ? "Nome" : "O que você vai levar", { exact: true }).fill(item);
};
const send = (p: Page) => p.getByRole("button", { name: "Colocar na lista" }).click();

test("do churrasco vazio até o share, com três celulares", async () => {
  const dono = await phone(), ana = await phone(), rui = await phone(320);
  await dono.goto(BASE); await shot(dono, "1-inicio");
  await dono.getByLabel("Nome da lista").fill("Churrasco"); await dono.getByLabel(/Descrição/).fill("Sábado, 14h, na casa do João");
  await dono.getByLabel(/Endereço/).fill("Rua das Flores, 10, Tijuca, Rio de Janeiro");
  await dono.getByRole("button", { name: "Criar lista" }).click(); await dono.waitForURL(/\/l\/.{12}$/);
  const url = dono.url();
  await dono.getByText("Ninguém colocou nada ainda").waitFor(); await shot(dono, "2-vazia");
  await add(dono, "João", "Carvão"); await send(dono); await dono.getByText("Carvão entrou na lista.").waitFor();

  await ana.goto(url); await add(ana, "Ana", "2 carvoes");
  await ana.getByText("Carvão já está na lista.").waitFor(); await ana.getByText("João vai levar.").waitFor(); await shot(ana, "3-duplicado");
  assert.equal(await ana.getByRole("button", { name: /^Tirar/ }).count(), 0, "Ana não pode tirar o item do João");
  assert.equal(await ana.getByRole("button", { name: "editar lista" }).count(), 0);
  await ana.getByRole("button", { name: "Levar também" }).click(); await ana.getByText("2x").waitFor();
  await add(ana, "Ana", "Pão de alho"); await send(ana); await ana.getByText("Pão de alho entrou").waitFor();
  await dono.getByText("Pão de alho", { exact: true }).waitFor({ timeout: 9000 }); // chegou sozinho no outro celular
  assert.equal(await dono.getByRole("button", { name: /^Tirar/ }).count(), 3, "quem criou pode tirar qualquer um");

  await dono.getByRole("button", { name: "+ nova lista" }).click(); await shot(dono, "4-nova-lista");
  const d = dono.getByRole("dialog"); await d.getByLabel("Nome da lista").fill("Convidados"); await d.getByLabel("Só o nome").check(); await d.getByLabel(/Limite/).fill("2");
  await d.getByRole("button", { name: "Criar lista" }).click(); await dono.getByRole("heading", { name: "Convidados" }).waitFor();
  await rui.goto(url); await rui.getByRole("link", { name: /Convidados/ }).click(); await rui.getByRole("heading", { name: "Convidados" }).waitFor();
  await add(rui, null, "Rui"); await send(rui); await rui.getByText("1 de 2").waitFor();
  await add(rui, null, "Marcos"); await send(rui); await rui.getByText("A lista está cheia.").waitFor(); await shot(rui, "5-nomes-cheia-320");
  await rui.getByRole("button", { name: "Tirar Marcos" }).click(); await rui.getByText("1 de 2").waitFor();

  await dono.goto(url); await dono.getByRole("button", { name: "editar lista" }).click();
  await dono.getByRole("dialog").getByLabel("Nome da lista").fill("Churrasco do Juice"); await dono.getByRole("button", { name: "Salvar" }).click();
  await dono.getByRole("heading", { name: "Churrasco do Juice" }).waitFor(); await shot(dono, "6-lista");
  for (const [name, type] of [["Texto", undefined], ["Imagem", "image/png"], ["Documento", "application/pdf"]] as const) {
    await dono.getByRole("button", { name: "Compartilhar" }).click();
    const b = dono.getByRole("dialog").getByRole("button", { name }); await b.and(dono.locator(":enabled")).waitFor(); if (name === "Texto") { await dono.waitForTimeout(700); await shot(dono, "7-compartilhar"); }
    await b.click(); await dono.getByRole("dialog").waitFor({ state: "detached" });
    const s = await dono.evaluate(() => (window as any).shared.at(-1));
    assert.ok(s.active, `${name}: share precisa sair no próprio toque`); assert.equal(s.type, type); assert.ok(s.text.includes(url), `${name}: leva o link`);
    if (name === "Texto") assert.ok(s.text.includes("📍 Rua das Flores") && s.text.includes("google.com/maps"), "leva o endereço");
    if (name === "Texto") assert.match(s.text, /Carvão \(2x\): João, Ana \(2 carvoes\)/);
    else { const buf = Buffer.from(s.b64, "base64"); assert.ok(buf.length > 2000); if (SHOTS) writeFileSync(`${SHOTS}/${s.name}`, buf); }
  }
  const html = await (await fetch(url)).text();
  const og = html.match(/property="og:image" content="([^"]+)"/)?.[1]; assert.ok(og && html.includes('og:title" content="Churrasco do Juice"'));
  const img = await fetch(BASE + new URL(og!.replaceAll("&amp;", "&")).pathname); assert.equal(img.headers.get("content-type"), "image/png");
  const png = Buffer.from(await img.arrayBuffer()); assert.ok(png.length < 300_000); if (SHOTS) writeFileSync(`${SHOTS}/8-previa-link.png`, png);

  for (const p of [dono, ana, rui]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada vaza para o lado");
  await dono.getByRole("link", { name: /Convidados/ }).click(); await dono.getByRole("heading", { name: "Convidados" }).waitFor();
  await dono.getByRole("button", { name: "editar lista" }).click(); await dono.getByRole("button", { name: "Apagar esta lista" }).click();
  await dono.waitForURL(url); assert.equal(await dono.getByRole("link", { name: /Convidados/ }).count(), 0);
});
test("sem share no navegador, copia o texto e baixa o arquivo", async () => {
  const p = await phone(); await p.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(BASE).origin });
  await p.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await p.goto(BASE); await p.getByLabel("Nome da lista").fill("Jogos"); await p.getByRole("button", { name: "Criar lista" }).click(); await p.waitForURL(/\/l\//);
  await p.getByRole("button", { name: "Compartilhar" }).click(); const d = p.getByRole("dialog");
  await d.getByRole("button", { name: "Texto" }).click(); await d.getByText("Texto copiado").waitFor();
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /\*Jogos\*/);
  const [file] = await Promise.all([p.waitForEvent("download"), d.getByRole("button", { name: "Documento" }).click()]); assert.equal(file.suggestedFilename(), "lista-jogos.pdf");
});
test("link quebrado explica o que aconteceu", async () => {
  const p = await phone(); const r = await p.goto(`${BASE}/l/nao-existe-1`); assert.equal(r!.status(), 404); await p.getByText("esta lista não existe mais").waitFor();
});
test("nenhum erro no console", () => assert.deepEqual(problems, []));
