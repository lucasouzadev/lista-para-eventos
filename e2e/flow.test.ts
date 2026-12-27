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
const open = (p: Page) => p.getByRole("button", { name: "Adicionar à lista" }).click();
const close = (p: Page) => p.getByRole("button", { name: "Fechar" }).click();
const goList = async (p: Page, name: RegExp) => { await p.locator("h1 button").click(); await p.getByRole("link", { name }).click(); };
const share = (p: Page) => p.getByRole("button", { name: "Compartilhar", exact: true }).click();
const editable = (p: Page) => p.getByRole("button", { name: /^Editar (?!lista)/ });
const menu = async (p: Page, name: string | RegExp) => {
  await p.getByRole("button", { name: "Menu" }).click();
  await p.getByRole("button", { name }).or(p.getByRole("link", { name })).click();
};
const add = async (p: Page, person: string | null, item: string, link?: string) => {
  if (!(await p.getByRole("dialog").count())) await open(p);
  if (person) await p.getByLabel("Seu nome").fill(person);
  await p.getByLabel(person === null ? "Nome" : "O que você vai levar", { exact: true }).fill(item);
  if (link) await p.getByLabel(/Link/).fill(link);
};
const send = (p: Page) => p.getByRole("button", { name: "Colocar na lista" }).click();
const more = (p: Page) => p.getByText("Mais opções").click();

test("do churrasco vazio até o share, com três celulares", async () => {
  const dono = await phone(), ana = await phone(), rui = await phone(320);
  await dono.goto(BASE); await shot(dono, "1-inicio");
  await dono.getByLabel("Nome da lista").fill("Churrasco"); await more(dono); await dono.getByLabel(/Descrição/).fill("Sábado, 14h, na casa do João");
  await dono.getByLabel(/Endereço/).fill("Rua das Flores, 10, Tijuca, Rio de Janeiro");
  await dono.getByRole("button", { name: "Criar lista" }).click(); await dono.waitForURL(/\/l\/.{12}$/);
  const url = dono.url();
  await dono.getByText("Ninguém colocou nada ainda").waitFor(); await shot(dono, "2-vazia");
  await add(dono, "João", "Carvão", "loja.com/carvao"); await send(dono); await dono.getByText("Carvão entrou na lista.").waitFor();

  await ana.goto(url); await add(ana, "Ana", "2 carvoes");
  await ana.getByText("Carvão já está na lista.").waitFor(); await ana.getByText("João vai levar.").waitFor(); await shot(ana, "3-duplicado");
  assert.equal(await ana.getByRole("button", { name: /^Editar .* de João/ }).count(), 0, "Ana não pode mexer no item do João");
  await close(ana); await ana.getByRole("button", { name: "Menu" }).click();
  assert.equal(await ana.getByRole("button", { name: "Editar lista" }).count(), 0); await ana.keyboard.press("Escape");
  assert.equal(await ana.getByRole("link", { name: "Abrir link de João" }).getAttribute("href"), "https://loja.com/carvao");
  await add(ana, "Ana", "2 carvoes");
  await ana.getByRole("button", { name: "Levar também" }).click(); await ana.getByText("2x").waitFor();
  await add(ana, "Ana", "Pão de alho"); await send(ana); await ana.getByText("Pão de alho entrou").waitFor();
  await dono.getByText("Pão de alho", { exact: true }).waitFor({ timeout: 9000 }); // chegou sozinho no outro celular
  assert.equal(await editable(dono).count(), 3, "quem criou pode tirar qualquer um");

  await menu(dono, "Nova lista"); await shot(dono, "4-nova-lista");
  const d = dono.getByRole("dialog"); await d.getByLabel("Nome da lista").fill("Convidados"); await more(dono); await d.getByLabel("Só o nome").check(); await d.getByLabel(/Limite/).fill("2");
  await d.getByRole("button", { name: "Criar lista" }).click(); await dono.getByRole("heading", { name: "Convidados" }).waitFor();
  await rui.goto(url); await goList(rui, /Convidados/); await rui.getByRole("heading", { name: "Convidados" }).waitFor();
  await add(rui, null, "Rui"); await send(rui); await rui.getByText("Rui entrou").waitFor();
  await add(rui, null, "Marcos"); await send(rui); await rui.getByText("Marcos entrou").waitFor();
  await open(rui); await rui.getByText("A lista está cheia.").waitFor(); await shot(rui, "5-nomes-cheia-320"); await close(rui);
  await rui.getByRole("button", { name: "Editar Marcos" }).click(); await rui.getByRole("button", { name: "Tirar da lista" }).click(); await rui.getByRole("button", { name: "Toque de novo para tirar" }).click(); await rui.getByText("Marcos", { exact: true }).waitFor({ state: "detached" });

  await dono.goto(url); await menu(dono, "Editar lista");
  await dono.getByRole("dialog").getByLabel("Nome da lista").fill("Churrasco do Juice"); await dono.getByRole("button", { name: "Salvar" }).click();
  await dono.getByRole("heading", { name: "Churrasco do Juice" }).waitFor(); await shot(dono, "6-lista");
  for (const [name, type] of [["Texto", undefined], ["Imagem", "image/png"], ["Documento", "application/pdf"]] as const) {
    await share(dono);
    const b = dono.getByRole("dialog").getByRole("button", { name }); await b.and(dono.locator(":enabled")).waitFor(); if (name === "Texto") { await dono.waitForTimeout(700); await shot(dono, "7-compartilhar"); }
    await b.click(); await dono.getByRole("dialog").waitFor({ state: "detached" });
    const s = await dono.evaluate(() => (window as any).shared.at(-1));
    assert.ok(s.active, `${name}: share precisa sair no próprio toque`); assert.equal(s.type, type); assert.ok(s.text.includes(url), `${name}: leva o link`);
    if (name === "Texto") assert.ok(s.text.includes("📍 Rua das Flores") && s.text.includes("google.com/maps"), "leva o endereço");
    if (name === "Texto") assert.match(s.text, /Links:\nCarvão \(João\): https:\/\/loja\.com\/carvao/);
    if (name === "Texto") assert.match(s.text, /Carvão \(2x\): João, Ana \(2 carvoes\)/);
    else { const buf = Buffer.from(s.b64, "base64"); assert.ok(buf.length > 2000); if (SHOTS) writeFileSync(`${SHOTS}/${s.name}`, buf); }
  }
  const html = await (await fetch(url)).text();
  const og = html.match(/property="og:image" content="([^"]+)"/)?.[1]; assert.ok(og && html.includes('og:title" content="Churrasco do Juice"'));
  const img = await fetch(BASE + new URL(og!.replaceAll("&amp;", "&")).pathname); assert.equal(img.headers.get("content-type"), "image/png");
  const png = Buffer.from(await img.arrayBuffer()); assert.ok(png.length < 300_000); if (SHOTS) writeFileSync(`${SHOTS}/8-previa-link.png`, png);

  for (const p of [dono, ana, rui]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada vaza para o lado");
  await goList(dono, /Convidados/); await dono.getByRole("heading", { name: "Convidados" }).waitFor();
  await menu(dono, "Editar lista"); await dono.getByRole("button", { name: "Apagar esta lista" }).click(); await dono.getByRole("button", { name: "Toque de novo: apaga tudo" }).click();
  await dono.waitForURL(url); assert.equal(await dono.locator("h1 button").count(), 0, "sobrou uma lista só: o título deixa de ser seletor");
});
test("sem share no navegador, copia o texto e baixa o arquivo", async () => {
  const p = await phone(); await p.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(BASE).origin });
  await p.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await p.goto(BASE); await p.getByLabel("Nome da lista").fill("Jogos"); await p.getByRole("button", { name: "Criar lista" }).click(); await p.waitForURL(/\/l\//);
  await share(p); const d = p.getByRole("dialog");
  await d.getByRole("button", { name: "Texto" }).click(); await d.getByRole("button", { name: /Copiado/ }).waitFor();
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /\*Jogos\*/);
  const [file] = await Promise.all([p.waitForEvent("download"), d.getByRole("button", { name: "Documento" }).click()]); assert.equal(file.suggestedFilename(), "lista-jogos.pdf");
});
test("link quebrado explica o que aconteceu", async () => {
  const p = await phone(); const r = await p.goto(`${BASE}/l/nao-existe-1`); assert.equal(r!.status(), 404); await p.getByText("esta lista não existe mais").waitFor();
});
test("nenhum erro no console", () => assert.deepEqual(problems, []));
