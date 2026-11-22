// Local-only: captures showcase screenshots using a fictional sample resume.
// Run: npm run dev -- -p 3100
//      SAMPLE_PDF=/path/to/sample-resume.pdf node docs/screenshots/capture.mjs
// Needs `playwright` resolvable (e.g. npm i -D playwright) and GROQ_API_KEY in .env.local.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";

const BASE = "http://localhost:3100";
const OUT = process.env.OUT_DIR ?? path.dirname(fileURLToPath(import.meta.url));
const PDF = process.env.SAMPLE_PDF;
const JD = "Looking for a Frontend Engineer with strong React, Next.js and TypeScript experience, testing (Jest, Playwright), accessibility knowledge, and CI/CD familiarity. GraphQL a plus.";
const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

const browser = await chromium.launch();
for (const [label, vp] of Object.entries(SIZES)) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, reducedMotion: "reduce", isMobile: label === "mobile", hasTouch: label === "mobile", colorScheme: "light" });
  const page = await ctx.newPage();
  const shot = async (name) => {
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `${name}-${label}.png`) });
    console.log("saved", `${name}-${label}.png`);
  };
  const scrollTo = (locator) => locator.evaluate((el) => { el.scrollIntoView({ behavior: "instant", block: "start" }); window.scrollBy({ top: -28, behavior: "instant" }); });

  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: "html{scroll-behavior:auto!important} nextjs-portal{display:none!important}" }); // hide Next dev badge
  await shot("home");

  await page.locator("input[type=file]").setInputFiles(PDF);
  await page.getByText("Match to a specific job?").click();
  await page.locator("textarea").fill(JD);
  await shot("upload");

  await page.getByRole("button", { name: "Analyze Resume" }).click();
  await page.locator("#analysis-results").waitFor({ timeout: 90000 });
  await page.waitForTimeout(2500);
  await scrollTo(page.locator("#analysis-results"));
  await shot("analysis");

  await page.getByRole("button", { name: "Generate Interview Questions" }).click();
  await page.getByText("Generating interview questions...").waitFor({ state: "detached", timeout: 90000 });
  await page.waitForTimeout(1500);
  await scrollTo(page.getByRole("heading", { name: "Interview Questions" }));
  await shot("questions");

  await page.getByLabel("Toggle dark mode").click();
  await scrollTo(page.locator("#analysis-results"));
  await shot("analysis-dark");
  await ctx.close();
}
await browser.close();
