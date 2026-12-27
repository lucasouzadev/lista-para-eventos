// Uso amigável no celular e no computador. Precisa do site no ar em BASE_URL.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000", SHOTS = process.env.SHOTS;
let browser: Browser, page: Page;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  page = await browser.newPage({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true, locale: "pt-BR" });
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});
after(() => browser.close());
const shot = async (n: string) => { if (SHOTS) await page.waitForTimeout(300), await page.screenshot({ path: `${SHOTS}/${n}.png` }); };

/** Alvos de toque pequenos, campos que dão zoom no iPhone e sobra lateral. */
async function friendly(where: string) {
  const bad = await page.evaluate(() => {
    const scope = document.querySelector("dialog[open]") ?? document;
    const seen = [...scope.querySelectorAll<HTMLElement>("button:not(.backdrop), a, summary, input:not([type=radio])")].filter(e => e.offsetParent || e.closest(".bar"));
    return [
      ...seen.filter(e => !e.classList.contains("logo") && e.getBoundingClientRect().height < 44).map(e => `alvo pequeno: ${e.textContent || e.getAttribute("name")}`),
      ...seen.filter(e => e.tagName === "INPUT" && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => `zoom no campo: ${e.getAttribute("name")}`),
      ...(document.documentElement.scrollWidth > innerWidth ? ["sobra para o lado"] : []),
    ];
  });
  assert.deepEqual(bad, [], where);
}
const style = (selector: string, prop: string) => page.locator(selector).first().evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), prop);
const blocked = (selector: string, type: string) => page.locator(selector).first().evaluate((e, t) => !e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true })), type);

const ADDRESS = "Rua das Flores, 10, Tijuca, Rio de Janeiro";
const button = (name: string) => page.getByRole("button", { name, exact: true });

test("criação limpa: só o nome à vista", async () => {
  await page.goto(BASE); await friendly("início");
  assert.equal(await page.locator("form input:visible").count(), 1); await shot("ux-0-inicio");
  await page.getByText("Mais opções").click(); await friendly("mais opções");
  await page.getByLabel("Nome da lista").fill("Churrasco"); await page.getByLabel(/Endereço/).fill(ADDRESS);
  await button("Criar lista").click(); await page.waitForURL(/\/l\/.{12}$/); await page.getByRole("heading", { name: "Churrasco" }).waitFor();
});

test("a tela mostra o conteúdo; o resto fica na barra e nas folhas", async () => {
  await page.locator("main button:visible").first().waitFor();
  assert.deepEqual(await page.locator("main button:visible").evaluateAll(b => b.map(e => e.getAttribute("aria-label") ?? e.textContent)), [ADDRESS, "Menu", "Filtrar", "Compartilhar", "Adicionar à lista"]);
  assert.equal(await page.locator("input:visible, nav:visible").count(), 0);
  await friendly("lista"); await shot("ux-1-lista");

  await button(ADDRESS).click();
  for (const [name, host] of [["Google Maps", "www.google.com"], ["Apple Maps", "maps.apple.com"]]) {
    const link = page.getByRole("link", { name });
    assert.equal(new URL((await link.getAttribute("href"))!).host, host); assert.equal(await link.getAttribute("target"), "_blank");
  }
  await friendly("mapas"); await shot("ux-2-mapas"); await button("Fechar").click();

  await button("Adicionar à lista").click(); await friendly("novo item"); await shot("ux-3-item");
  await page.getByLabel("Seu nome").fill("Juice"); await page.getByLabel("O que você vai levar").fill("Gelo");
  await page.getByLabel(/Link/).fill("não é link"); await button("Colocar na lista").click();
  await page.getByText("Esse link não parece um site").waitFor();
  await page.getByLabel(/Link/).fill("mercado.com/gelo"); await button("Colocar na lista").click();
  await page.getByRole("dialog").waitFor({ state: "detached" }); await page.getByRole("link", { name: "Abrir link de Juice" }).waitFor();
  await shot("ux-4-com-item");

  await button("Menu").click(); await friendly("menu"); await shot("ux-5-menu");
  await page.keyboard.press("Escape"); await button("Editar lista").waitFor({ state: "detached" });
  await button("Menu").click(); await page.mouse.click(10, 600); await button("Editar lista").waitFor({ state: "detached" });
  await button("Menu").click(); await button("Nova lista").click(); await page.getByText("Mais opções").click();
  assert.equal(await page.getByLabel(/Endereço/).inputValue(), ADDRESS); await button("Fechar").click();
  await button("Menu").click(); await button("Editar lista").click(); await page.getByLabel(/Endereço/).fill(""); await button("Salvar").click();
  await button(ADDRESS).waitFor({ state: "detached" });
});

test("sem menu, seleção, arrasto ou puxar para recarregar; campos continuam normais", async () => {
  assert.equal(await blocked("h1", "contextmenu"), true, "botão direito / toque longo");
  assert.equal(await blocked("h1", "dragstart"), true, "arrastar");
  await button("Adicionar à lista").click();
  assert.equal(await blocked("form input", "contextmenu"), false, "colar no campo continua");
  assert.equal(await style("h1", "user-select"), "none");
  assert.equal(await style("form input", "user-select"), "text");
  assert.equal(await style("html", "touch-action"), "manipulation");
  assert.equal(await style("body", "overscroll-behavior-y"), "none");
});
