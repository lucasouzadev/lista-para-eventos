// Polimento: fechar cada recurso, falhas comuns, teclado do celular e uso no computador.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000", SHOTS = process.env.SHOTS;
let browser: Browser, page: Page, url: string; const problems: string[] = [];
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  page = await browser.newPage({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: "pt-BR" });
  page.on("pageerror", e => problems.push(`erro: ${e.message}`));
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});
after(() => browser.close());

const shot = async (n: string) => { if (SHOTS) await page.waitForTimeout(400), await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const gone = (what = page.getByRole("dialog")) => what.waitFor({ state: "detached" });
const items = () => page.locator(".items > li b").allTextContents();
const add = async (person: string, item: string) => {
  await button("Adicionar à lista").click();
  await page.getByLabel("Seu nome").fill(person); await page.getByLabel("O que você vai levar").fill(item);
  await button("Colocar na lista").click(); await gone();
};
const fits = async (where: string) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${where}: vazou para o lado`);
const inside = async (selector: string) => {
  const box = (await page.locator(selector).boundingBox())!, view = page.viewportSize()!;
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height, `${selector} saiu da tela: ${JSON.stringify(box)}`);
};

test("prepara a lista", async () => {
  await page.goto(BASE); await page.getByLabel("Nome da lista").fill("Churrasco"); await button("Criar lista").click();
  await page.waitForURL(/\/l\/.{12}$/); url = page.url();
  await add("Juice", "Refrigerante"); await add("Juice", "Arroz"); await add("Juice", "Zimbro");
});

test("toda folha fecha no X, no Esc e no toque fora, sem contorno no X", async () => {
  for (const [opener, inner] of [["Adicionar à lista", null], ["Compartilhar", null], ["Menu", "Editar lista"], ["Menu", "Nova lista"], [/^Editar Arroz/, null]] as const) {
    for (const how of ["x", "esc", "fora"]) {
      await button(opener).click(); if (inner) await button(inner).click();
      await page.getByRole("dialog").waitFor();
      assert.equal(await page.evaluate(() => document.activeElement?.tagName), "DIALOG", "o foco não pula para o X");
      assert.equal(await page.locator("html").evaluate(e => getComputedStyle(e).overflow), "hidden", "a lista não rola por trás");
      if (how === "x") await button("Fechar").click(); else if (how === "esc") await page.keyboard.press("Escape"); else await page.mouse.click(195, 8);
      await gone();
    }
  }
});

test("arrastar de dentro para fora não fecha nem apaga o que foi escrito", async () => {
  await button("Adicionar à lista").click(); await page.getByLabel("Seu nome").fill("Ana");
  const box = (await page.getByLabel("Seu nome").boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(195, 8, { steps: 5 }); await page.mouse.up();
  assert.equal(await page.getByLabel("Seu nome").inputValue(), "Ana");
  await button("Fechar").click(); await gone();
});

test("o … fica no cabeçalho, a barra tem três botões e mostra qual está acionado", async () => {
  const menu = (await page.locator(".hero").getByRole("button", { name: "Menu" }).boundingBox())!;
  assert.ok(menu.y < 80 && menu.x > 300, "… no canto de cima");
  assert.deepEqual(await page.locator(".dock button:visible").evaluateAll(b => b.map(e => e.getAttribute("aria-label"))), ["Filtrar", "Compartilhar", "Adicionar à lista"]);
  const fill = (name: string) => button(name).evaluate(e => getComputedStyle(e).backgroundColor);
  for (const name of ["Filtrar", "Compartilhar", "Adicionar à lista"]) {
    const idle = await fill(name);
    await button(name).click();
    assert.equal(await button(name).getAttribute("aria-expanded").catch(() => null) ?? await page.locator(`.dock [aria-label="${name}"]`).getAttribute("aria-expanded"), "true", name);
    await page.waitForTimeout(250);
    assert.notEqual(await page.locator(`.dock [aria-label="${name}"]`).evaluate(e => getComputedStyle(e).backgroundColor), idle, `${name}: acionado muda de cor`);
    if (name === "Filtrar") await shot("p-0-acionado");
    await page.keyboard.press("Escape"); await gone(page.locator(".menu")); await gone();
    await page.locator(`.dock [aria-label="${name}"][aria-expanded=false]`).waitFor(); // o "close" do navegador chega depois
    await page.waitForTimeout(250); // a cor volta com uma transição curta
    assert.equal(await fill(name), idle, `${name}: volta ao normal`);
  }
  assert.equal(await page.locator(".dock .sorted").count(), 0);
  await button("Filtrar").click(); await button("Recentes").click(); assert.equal(await page.locator(".dock .sorted").count(), 1, "ponto avisa que há filtro");
  await button("Filtrar").click(); await button("Mais antigos").click(); assert.equal(await page.locator(".dock .sorted").count(), 0);
});

test("todo botão reage ao toque", async () => {
  const pressed = async (target: ReturnType<typeof button>, what: string) => {
    const box = (await target.boundingBox())!; await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.waitForTimeout(250);
    assert.notEqual(await target.evaluate(e => getComputedStyle(e).transform), "none", `${what}: afunda`);
    await page.mouse.move(2, 300); await page.mouse.up(); await page.waitForTimeout(200);
  };
  for (const name of ["Menu", "Filtrar", "Compartilhar", "Adicionar à lista"]) await pressed(button(name), name);
  await button("Compartilhar").click(); await pressed(button(/Copiar link/), "cartão de compartilhar"); await button("Fechar").click(); await gone();
});

test("o resultado aparece no próprio botão, sem frase embaixo", async () => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(BASE).origin });
  await button("Compartilhar").click(); const dialog = page.getByRole("dialog");
  await button(/Copiar link/).click(); await button(/Copiado/).waitFor(); await shot("p-0b-copiado");
  assert.equal(await dialog.locator(".note").textContent(), "");
  await button(/Copiar link/).waitFor({ timeout: 4000 }); await button("Fechar").click(); await gone();

  await add("Juice", "Guaraná"); await page.locator(".dock [data-ok]").waitFor(); await shot("p-0c-item-colocado");
  assert.equal(await page.locator(".toast").count(), 0);
  await page.locator(".dock [data-ok]").waitFor({ state: "detached", timeout: 4000 });
  await button(/^Editar Guaraná/).click(); await button("Tirar da lista").click(); await button("Toque de novo para tirar").click(); await gone();
});

test("menu e filtro fecham com Esc, toque fora e ao escolher, e cabem em 320px", async () => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const name of ["Menu", "Filtrar"]) {
    await button(name).click(); await inside(".menu"); await shot(`p-1-${name.toLowerCase()}`);
    await page.keyboard.press("Escape"); await gone(page.locator(".menu"));
    await button(name).click(); await page.mouse.click(20, 400); await gone(page.locator(".menu")); // fora do menu de cima e do de baixo
  }
  assert.deepEqual(await items(), ["Refrigerante", "Arroz", "Zimbro"], "mais antigos é o padrão");
  for (const [order, expected] of [["Recentes", ["Zimbro", "Arroz", "Refrigerante"]], ["A–Z", ["Arroz", "Refrigerante", "Zimbro"]]] as const) {
    await button("Filtrar").click(); await button(order).click(); await gone(page.locator(".menu"));
    assert.deepEqual(await items(), expected);
  }
  await page.reload(); await page.waitForFunction(() => document.querySelector(".items b")?.textContent === "Arroz");
  await page.setViewportSize({ width: 390, height: 760 });
});

test("editar item: troca, avisa repetido e não perde nada", async () => {
  await button(/^Editar Zimbro/).click();
  assert.equal(await page.getByLabel("O que você vai levar").inputValue(), "Zimbro");
  await page.getByLabel("O que você vai levar").fill("arroz"); await page.getByText("Arroz já está na lista.").waitFor(); await shot("p-2-editar-repetido");
  await page.getByLabel("O que você vai levar").fill("Gelo"); await button("Salvar").click(); await gone();
  await page.getByText("Alteração salva.").waitFor(); assert.deepEqual(await items(), ["Arroz", "Gelo", "Refrigerante"]);
});

test("tirar pede dois toques e desarma sozinho", async () => {
  await button(/^Editar Gelo/).click(); await button("Tirar da lista").click(); await button("Toque de novo para tirar").waitFor();
  await button("Tirar da lista").waitFor({ timeout: 6000 }); await button("Fechar").click(); await gone();
  assert.ok((await items()).includes("Gelo"), "um toque só não apaga");
});

test("falhas comuns: campo vazio, toque duplo e sem internet", async () => {
  await button("Adicionar à lista").click(); await page.getByLabel("Seu nome").fill(""); await button("Colocar na lista").click();
  await page.getByText("Escreva o seu nome.").waitFor(); assert.equal(await page.evaluate(() => (document.activeElement as HTMLInputElement).autocomplete), "given-name");
  await page.getByLabel("Seu nome").fill("Juice"); await page.getByLabel("Seu nome").press("Enter");
  assert.equal(await page.evaluate(() => (document.activeElement as HTMLInputElement).placeholder), "Um item por vez", "Enter passa para o item");
  await page.getByLabel("O que você vai levar").fill("Copos");
  await page.context().setOffline(true); await button("Colocar na lista").click(); await page.getByRole("alert").filter({ hasText: "Sem conexão" }).first().waitFor();
  assert.equal(await page.getByLabel("O que você vai levar").inputValue(), "Copos", "o que foi escrito continua");
  await page.context().setOffline(false); await button("Colocar na lista").dblclick(); await gone();
  await page.waitForTimeout(800); assert.equal((await items()).filter(i => i === "Copos").length, 1);
  assert.equal(await page.locator(".count").count(), 0, "toque duplo não duplicou");
});

test("teclado aberto: a folha sobe e o botão continua alcançável", async () => {
  await button("Adicionar à lista").click(); await page.getByLabel("O que você vai levar").focus();
  // iPhone: a página não encolhe, só a janela visível. Aqui a altura do teclado é simulada.
  await page.evaluate(() => { Object.defineProperty(window.visualViewport!, "height", { configurable: true, get: () => innerHeight - 320 }); window.visualViewport!.dispatchEvent(new Event("resize")); });
  await page.waitForTimeout(350); // a folha termina de subir
  const box = (await page.locator("dialog").boundingBox())!; assert.ok(box.y >= 0 && box.y + box.height <= 760 - 320 + 1, `folha atrás do teclado: ${JSON.stringify(box)}`);
  await button("Colocar na lista").scrollIntoViewIfNeeded(); const b = (await button("Colocar na lista").boundingBox())!; assert.ok(b.y + b.height <= 440);
  await shot("p-3-teclado-ios");
  await page.evaluate(() => { delete (window.visualViewport as any).height; window.visualViewport!.dispatchEvent(new Event("resize")); });
  // Android: a própria página encolhe.
  await page.setViewportSize({ width: 390, height: 420 }); await inside("dialog"); await page.setViewportSize({ width: 390, height: 760 });
  await button("Fechar").click(); await gone();
});

test("capa: entra, desaparece na lista em degradê e pode sair", async () => {
  const plain = await page.locator(".hero").evaluate(e => getComputedStyle(e).backgroundColor);
  assert.notEqual(plain, await page.locator("body").evaluate(e => getComputedStyle(e).backgroundColor), "sem imagem o cabeçalho tem cor própria");
  await shot("p-4-sem-capa");
  const photo = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 2400; c.height = 1600; const x = c.getContext("2d")!;
    const g = x.createLinearGradient(0, 0, 2400, 1600); g.addColorStop(0, "#f2a65a"); g.addColorStop(1, "#3d6b8c"); x.fillStyle = g; x.fillRect(0, 0, 2400, 1600);
    x.fillStyle = "#fff"; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(200 + i * 250, 500 + (i % 3) * 200, 110, 0, 7); x.fill(); }
    return c.toDataURL("image/png").split(",")[1];
  });
  await button("Menu").click(); await button("Editar lista").click();
  await page.locator("input[type=file]").setInputFiles({ name: "x.txt", mimeType: "image/png", buffer: Buffer.from("isto não é imagem") });
  await page.getByText("Não consegui usar essa imagem").waitFor();
  await page.locator("input[type=file]").setInputFiles({ name: "festa.png", mimeType: "image/png", buffer: Buffer.from(photo, "base64") });
  await button("Tirar imagem").waitFor(); await shot("p-5-editar-capa"); await button("Fechar").click(); await gone();
  await page.waitForFunction(() => (document.querySelector(".cover") as HTMLImageElement | null)?.naturalWidth === 1280);
  assert.match(await page.locator(".hero").evaluate(e => getComputedStyle(e, "::after").backgroundImage), /gradient/);
  await fits("com capa"); await shot("p-6-com-capa");
  const src = (await page.locator(".cover").getAttribute("src"))!;
  const res = await page.request.get(BASE + src); assert.equal(res.headers()["content-type"], "image/jpeg");
  const id = url.split("/").pop();
  const stranger = await page.request.put(`${BASE}/api/lists/${id}/cover`, { headers: { "x-device": "outro-aparelho-000", "Content-Type": "image/jpeg" }, data: await res.body() });
  assert.equal(stranger.status(), 403, "só quem criou troca a imagem");
  await button("Menu").click(); await button("Editar lista").click(); await button("Tirar imagem").click(); await button("Adicionar imagem").or(page.getByText("Adicionar imagem")).first().waitFor();
  await button("Fechar").click(); await gone(); await gone(page.locator(".cover"));
});

test("textos enormes não quebram a tela, e o último item não fica atrás da barra", async () => {
  await page.setViewportSize({ width: 320, height: 640 });
  await add("N".repeat(40), "Supercalifragilisticexpialidocioso".repeat(2)); await fits("item enorme");
  for (const n of ["Pratos", "Guardanapos", "Sal", "Limão"]) await add("Juice", n);
  await page.mouse.wheel(0, 4000); await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const last = (await page.locator(".items > li").last().boundingBox())!, dock = (await page.locator(".dock .round").first().boundingBox())!;
  assert.ok(last.y + last.height <= dock.y, "último item coberto pela barra"); await shot("p-7-fim-320");
});

test("computador: folha centrada, tudo pelo teclado e contorno discreto", async () => {
  const desk = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: "pt-BR" });
  desk.on("pageerror", e => problems.push(`erro: ${e.message}`));
  await desk.goto(url); await desk.getByRole("button", { name: "Adicionar à lista" }).waitFor();
  let name = "";
  for (let i = 0; i < 40 && name !== "Adicionar à lista"; i++) { await desk.keyboard.press("Tab"); name = await desk.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""); }
  assert.equal(name, "Adicionar à lista", "chega no + pelo Tab");
  const outline = await desk.evaluate(() => getComputedStyle(document.activeElement!).outlineColor);
  assert.ok(!outline.includes("255, 1") || outline.includes("245"), `contorno: ${outline}`);
  const ember = await desk.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ember").trim());
  assert.notEqual(outline, ember);
  await desk.keyboard.press("Enter"); const d = desk.getByRole("dialog"); await d.waitFor();
  const box = (await d.boundingBox())!; assert.ok(Math.abs(box.x + box.width / 2 - 640) < 2 && box.y > 20, "folha no meio da tela");
  if (SHOTS) await desk.screenshot({ path: `${SHOTS}/p-8-desktop-folha.png` });
  await desk.keyboard.press("Escape"); await d.waitFor({ state: "detached" });
  if (SHOTS) await desk.screenshot({ path: `${SHOTS}/p-9-desktop.png` });
  await desk.close();
});

test("nenhum erro na página", () => assert.deepEqual(problems, []));
