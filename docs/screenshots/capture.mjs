// Run the dev server on port 3100 and install Chromium with Playwright.
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3100";
const output = process.env.OUT_DIR ?? fileURLToPath(new URL("./raw/", import.meta.url));
const pdf = process.env.SAMPLE_PDF;
const jobDescription = "Looking for a Frontend Engineer with strong React, Next.js and TypeScript experience, testing (Jest, Playwright), accessibility knowledge, and CI/CD familiarity. GraphQL a plus.";
const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [size, viewport] of Object.entries(viewports)) {
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
      isMobile: size === "mobile",
      hasTouch: size === "mobile",
      colorScheme: "light",
    });
    try {
      const response = await page.goto(base);
      if (!response?.ok()) throw new Error(`Could not open ${base} (HTTP ${response?.status()})`);
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      const shot = async (name) => {
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const filename = path.join(output, `${name}-${size}.png`);
        await page.screenshot({ path: filename, fullPage: true, animations: "disabled" });
        console.log(`Saved ${filename}`);
      };
      const button = (name) => page.getByRole("button", { name, exact: true });
      const scorecard = page.locator("#analysis-results");

      await button("Try the demo").waitFor();
      await shot("home");

      if (pdf) {
        // Keep the real upload flow available for captures with a fictional PDF.
        await page.locator("input[type=file]").setInputFiles(pdf);
        await button("Match to a specific job?").click();
        await page.getByRole("textbox", { name: "Job description" }).fill(jobDescription);
        await shot("upload");
        await button("Analyze Resume").click();
      } else {
        await button("Try the demo").click();
      }
      await scorecard.waitFor({ timeout: 90_000 });
      await shot("analysis");

      await button("Interview").click();
      if (pdf) {
        await button("Generate Interview Questions").click();
        await page.getByRole("status").filter({ hasText: "Interview questions are ready" }).waitFor({
          state: "attached",
          timeout: 90_000,
        });
      } else {
        await page.getByRole("heading", { name: "Interview Questions", exact: true }).waitFor();
      }
      await shot("questions");

      await button("Feedback").click();
      await page.getByLabel("Toggle dark mode").click();
      await page.locator("html.dark").waitFor();
      await shot("analysis-dark");
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
