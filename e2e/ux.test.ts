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
const shot = async (n: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };

/** Alvos de toque pequenos, campos que dão zoom no iPhone e sobra lateral. */
async function friendly(where: string) {
  const bad = await page.evaluate(() => {
    const scope = document.querySelector("dialog[open]") ?? document;
    const seen = [...scope.querySelectorAll<HTMLElement>("button, a, input:not([type=radio])")].filter(e => e.offsetParent || e.closest(".bar"));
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

test("endereço: aparece com os dois mapas e a lista nova já vem preenchida", async () => {
  await page.goto(BASE); await friendly("início");
  await page.getByLabel("Nome da lista").fill("Churrasco"); await page.getByLabel(/Endereço/).fill("Rua das Flores, 10, Tijuca, Rio de Janeiro");
  await page.getByRole("button", { name: "Criar lista" }).click(); await page.waitForURL(/\/l\/.{12}$/);
  for (const [name, host] of [["Google Maps", "www.google.com"], ["Apple Maps", "maps.apple.com"]]) {
    const link = page.getByRole("link", { name });
    assert.equal(new URL((await link.getAttribute("href"))!).host, host); assert.equal(await link.getAttribute("target"), "_blank");
  }
  await friendly("lista"); await shot("ux-1-endereco");
  await page.getByRole("button", { name: "+ nova lista" }).click();
  assert.equal(await page.getByRole("dialog").getByLabel(/Endereço/).inputValue(), "Rua das Flores, 10, Tijuca, Rio de Janeiro");
  await friendly("nova lista"); await page.getByRole("button", { name: "Fechar" }).click();
  await page.getByRole("button", { name: "Compartilhar" }).click(); await friendly("compartilhar"); await page.getByRole("button", { name: "Fechar" }).click();
  await page.getByRole("button", { name: "editar lista" }).click();
  await page.getByRole("dialog").getByLabel(/Endereço/).fill(""); await page.getByRole("button", { name: "Salvar" }).click();
  await page.getByRole("link", { name: "Google Maps" }).waitFor({ state: "detached" });
});

test("sem menu, seleção, arrasto ou puxar para recarregar; campos continuam normais", async () => {
  assert.equal(await blocked("h1", "contextmenu"), true, "botão direito / toque longo");
  assert.equal(await blocked("h1", "dragstart"), true, "arrastar");
  assert.equal(await blocked("input[name], form input", "contextmenu"), false, "colar no campo continua");
  assert.equal(await style("h1", "user-select"), "none");
  assert.equal(await style("form input", "user-select"), "text");
  assert.equal(await style("html", "touch-action"), "manipulation");
  assert.equal(await style("body", "overscroll-behavior-y"), "none");
});
