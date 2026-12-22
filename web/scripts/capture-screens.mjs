import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const BASE_URL = process.env.APP_URL || "http://localhost:5173";
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const OUT_DIR =
  process.env.OUT_DIR || path.resolve(process.cwd(), "screenshots", stamp);

const VIEWPORTS = [
  {
    name: "mobile-393",
    viewport: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
  },
  {
    name: "desktop-1440",
    viewport: { width: 1440, height: 900 },
    isMobile: false,
    hasTouch: false,
  },
];

// Rótulos exibidos na navegação (desktop ou mobile)
const TABS = [
  { slug: "01-inicio", matchers: ["Início"] },
  { slug: "02-campanha", matchers: ["Campanha", "Campanhas"] },
  { slug: "03-caixa", matchers: ["Caixa", "Caixa & Canais"] },
  { slug: "04-cardapio", matchers: ["Cardápio"] },
  { slug: "05-cozinha", matchers: ["Cozinha", "Cozinha & Pico"] },
  { slug: "06-mapa", matchers: ["Mapa"] },
];

async function clickTab(page, matchers, isMobile) {
  const navSelector = isMobile
    ? 'nav[aria-label="Navegação inferior"]'
    : 'nav[aria-label="Seções do painel"]';

  const nav = page.locator(navSelector).first();
  if ((await nav.count()) > 0 && (await nav.isVisible())) {
    for (const label of matchers) {
      const btn = nav.getByRole("button", { name: new RegExp(`^${label}$`, "i") });
      if ((await btn.count()) > 0 && (await btn.first().isVisible())) {
        await btn.first().click();
        return;
      }
    }
  }

  for (const label of matchers) {
    const fallbackBtn = page.getByRole("button", {
      name: new RegExp(label, "i"),
    });
    if ((await fallbackBtn.count()) > 0) {
      const count = await fallbackBtn.count();
      for (let i = 0; i < count; i++) {
        const candidate = fallbackBtn.nth(i);
        if (await candidate.isVisible()) {
          await candidate.click();
          return;
        }
      }
    }
  }

  throw new Error(`Não foi possível encontrar botão para aba: ${matchers.join(" / ")}`);
}

async function settlePage(page) {
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const imgs = Array.from(document.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", resolve, { once: true });
        });
      })
    );
  });
  await page.waitForTimeout(450);
}

async function run() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: vp.viewport,
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        deviceScaleFactor: 2,
      });

      const page = await context.newPage();
      await page.goto(BASE_URL, { waitUntil: "networkidle" });
      await settlePage(page);

      const vpDir = path.join(OUT_DIR, vp.name);
      await fs.mkdir(vpDir, { recursive: true });

      for (const tab of TABS) {
        await clickTab(page, tab.matchers, vp.isMobile);
        await page.evaluate(() => window.scrollTo(0, 0));
        await settlePage(page);

        const outPath = path.join(vpDir, `${tab.slug}.png`);
        await page.screenshot({ path: outPath, fullPage: true });
        console.log(`Salvo: ${outPath}`);
      }

      await context.close();
    }

    console.log(`\nConcluído. Arquivos em: ${OUT_DIR}`);
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error("Erro ao capturar telas:", err);
  process.exit(1);
});