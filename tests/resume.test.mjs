import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { readFile } from "node:fs/promises"
import { createServer } from "node:net"
import { after, before, describe, test } from "node:test"
import { setTimeout as delay } from "node:timers/promises"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"

const fixture = (name) => new URL(`./fixtures/${name}`, import.meta.url)
const providerMock = fileURLToPath(new URL("./mock-groq.mjs", import.meta.url))
let server, browser, base, normalPdf, columnsPdf, scanPdf, manyPagesPdf
let logs = ""

before(async () => {
  const listener = createServer()
  listener.listen(0, "127.0.0.1")
  await once(listener, "listening")
  const { port } = listener.address()
  await new Promise((resolve) => listener.close(resolve))

  base = `http://127.0.0.1:${port}`
  server = spawn(process.execPath, ["--import", providerMock, "node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: { ...process.env, GROQ_API_KEY: "server-fixture-key" },
    stdio: ["ignore", "pipe", "pipe"],
  })
  server.stdout.on("data", (data) => { logs += data })
  server.stderr.on("data", (data) => { logs += data })
  const deadline = Date.now() + 20_000
  while (true) {
    if ((await fetch(base).catch(() => null))?.ok) break
    if (server.exitCode !== null || Date.now() >= deadline) throw new Error(`Test server did not start.\n${logs}`)
    await delay(100)
  }

  browser = await chromium.launch()
  const page = await browser.newPage()
  try {
    await page.setContent("<h1>Jordan Example</h1><p>Built a fictional dashboard and improved reporting by 35%.</p>")
    normalPdf = await page.pdf()
    const preview = await page.screenshot()
    await page.setContent(`<img alt="" style="width:95%" src="data:image/png;base64,${preview.toString("base64")}">`)
    scanPdf = await page.pdf()
    await page.setContent('<main style="display:grid;grid-template-columns:1fr 1fr"><div><h2>Work history</h2><p>Fictional library team</p></div><div><h2>Technical skills</h2><p>TypeScript and accessibility</p></div></main>')
    columnsPdf = await page.pdf()
    await page.setContent(Array.from({ length: 26 }, (_, index) => `<p style="break-before:${index ? "page" : "auto"}">Sample page ${index + 1}</p>`).join(""))
    manyPagesPdf = await page.pdf()
  } finally {
    await page.close()
  }
})

after(async () => {
  await browser?.close()
  if (server && server.exitCode === null) {
    server.kill()
    await once(server, "exit")
  }
})

function upload(bytes, fileName = "resume.pdf", type = "application/pdf") {
  const form = new FormData()
  if (bytes) form.append("file", new Blob([bytes], { type }), fileName)
  return form
}

function post(path, data) {
  const isForm = data instanceof FormData
  return fetch(base + path, {
    method: "POST",
    headers: isForm ? undefined : { "Content-Type": "application/json" },
    body: isForm ? data : JSON.stringify(data),
  })
}

async function expectError(response, status, code) {
  const body = await response.json()
  assert.equal(response.status, status, JSON.stringify(body))
  assert.equal(body.code, code)
  assert.match(body.requestId, /^[a-f0-9-]{36}$/)
  assert.ok(body.error.length)
  return body
}

describe("Resume flow", { concurrency: true }, () => {
  test("includes the PDF worker and native bindings in both deployment bundles", async () => {
    for (const route of ["analyze", "extract"]) {
      const trace = new URL(`../.next/server/app/api/${route}/route.js.nft.json`, import.meta.url)
      const { files } = JSON.parse(await readFile(trace, "utf8"))
      assert.ok(files.some((file) => file.endsWith("/pdfjs-dist/legacy/build/pdf.worker.mjs")), route)
      assert.ok(files.some((file) => file.endsWith("/@napi-rs/canvas/index.js")), route)
      assert.ok(files.some((file) => file.includes("/@napi-rs/canvas-") && file.endsWith(".node")), route)
    }
  })

  test("extracts normal text, percentages, and text in both columns", async () => {
    const normal = await post("/api/extract", upload(normalPdf, "resume.pdf", "application/octet-stream"))
    assert.equal(normal.status, 200)
    assert.match((await normal.json()).text, /Jordan Example[\s\S]*35%/)
    const columns = await post("/api/extract", upload(columnsPdf))
    assert.equal(columns.status, 200)
    assert.match((await columns.json()).text, /Fictional library team[\s\S]*TypeScript and accessibility/)
  })

  test("reports distinct upload problems", async () => {
    // The committed PDF is a fictional example encrypted with fixture-password.
    const lockedPdf = await readFile(fixture("locked-resume.pdf"))
    for (const [form, status, code] of [
      [upload(), 400, "PDF_REQUIRED"],
      [upload(Buffer.alloc(0)), 400, "PDF_EMPTY"],
      [upload(Buffer.from("DOCX"), "resume.docx", "application/octet-stream"), 415, "PDF_TYPE"],
      [upload(Buffer.from("%PDF-1.7\nbroken document")), 422, "PDF_INVALID"],
      [upload(scanPdf), 422, "PDF_NO_TEXT"],
      [upload(lockedPdf), 422, "PDF_PASSWORD"],
      [upload(Buffer.alloc(4_000_001)), 413, "PDF_TOO_LARGE"],
      [upload(manyPagesPdf), 413, "PDF_TOO_MANY_PAGES"],
    ]) {
      await expectError(await post("/api/extract", form), status, code)
    }
  })

  test("handles bad requests and continues accepting direct PDF analysis", async () => {
    const incomplete = await fetch(base + "/api/analyze", {
      method: "POST", headers: { "Content-Type": "multipart/form-data" }, body: "no boundary",
    })
    await expectError(incomplete, 400, "INVALID_UPLOAD")
    const malformedJson = await fetch(base + "/api/generate-questions", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{",
    })
    await expectError(malformedJson, 400, "INVALID_REQUEST")
    await expectError(await post("/api/generate-questions", { resumeText: 1 }), 400, "RESUME_TEXT_REQUIRED")
    await expectError(await post("/api/analyze", { resumeText: "a".repeat(40_001) }), 413, "RESUME_TOO_LONG")
    const legacy = await post("/api/analyze", upload(normalPdf))
    assert.equal(legacy.status, 200)
    assert.match((await legacy.json()).text, /Jordan Example/)
  })

  test("returns useful provider failures and retries a temporary outage", async () => {
    await expectError(await post("/api/analyze", {
      resumeText: "Fictional resume", provider: "groq", apiKey: "rejected-fixture-key", model: "openai/gpt-oss-120b",
    }), 422, "PROVIDER_KEY_REJECTED")
    await expectError(await post("/api/generate-questions", { resumeText: "RATE_LIMIT_FIXTURE" }), 429, "PROVIDER_RATE_LIMIT")
    await expectError(await post("/api/analyze", { resumeText: "UNAVAILABLE_FIXTURE" }), 502, "PROVIDER_UNAVAILABLE")
    const invalid = await expectError(await post("/api/analyze", { resumeText: "INVALID_OUTPUT_FIXTURE" }), 502, "PROVIDER_INVALID_RESPONSE")
    assert.ok(logs.includes(invalid.requestId))
    assert.doesNotMatch(logs, /INVALID_OUTPUT_FIXTURE|rejected-fixture-key/)
    assert.equal((await post("/api/analyze", { resumeText: "RECOVERABLE_FIXTURE" })).status, 200)
  })

  test("ends a stalled provider request with a readable timeout", { timeout: 45_000 }, async () => {
    await expectError(await post("/api/analyze", { resumeText: "TIMEOUT_FIXTURE" }), 504, "PROVIDER_TIMEOUT")
  })

  test("shows inline errors and supports paste and retry without another upload", async () => {
    const page = await browser.newPage()
    try {
      await page.goto(base)
      const fileInput = page.locator("input[type=file]")
      const analyze = page.getByRole("button", { name: "Analyze Resume" })
      await fileInput.setInputFiles({ name: "resume.docx", mimeType: "application/octet-stream", buffer: Buffer.from("doc") })
      await page.getByText("Choose a PDF, or paste your resume text.", { exact: true }).waitFor()
      await page.route("**/api/extract", (route) => route.fulfill({ status: 413, body: "FUNCTION_PAYLOAD_TOO_LARGE" }), { times: 1 })
      await fileInput.setInputFiles({ name: "oversized.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(4_000_001) })
      await page.getByText("This PDF is larger than 4 MB.", { exact: false }).waitFor()
      assert.equal(await analyze.isEnabled(), false)
      await fileInput.setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: scanPdf })
      await analyze.click()
      await page.getByText("This PDF is larger than 4 MB.", { exact: false }).waitFor()
      await page.getByRole("button", { name: "Match to a specific job?" }).click()
      await page.getByRole("textbox", { name: "Job description" }).fill("A fictional job description.")
      await analyze.click()
      await page.getByText("We couldn't find selectable text.", { exact: false }).waitFor()
      await page.getByRole("button", { name: "Paste resume text" }).click()
      assert.equal(await page.getByRole("textbox", { name: "Job description" }).inputValue(), "A fictional job description.")
      await page.getByRole("textbox", { name: "Resume text" }).fill("Fictional pasted resume.")
      await analyze.click()
      await page.locator("#analysis-results").waitFor()

      let uploads = 0
      page.on("request", (request) => { if (request.url().endsWith("/api/extract")) uploads++ })
      await page.route("**/api/analyze", (route) => route.abort("failed"), { times: 1 })
      await page.getByRole("button", { name: "Upload", exact: true }).click()
      await page.getByRole("button", { name: "Upload a PDF instead" }).click()
      await fileInput.setInputFiles({ name: "retry.pdf", mimeType: "application/pdf", buffer: normalPdf })
      await analyze.click()
      await page.getByText("We couldn't reach the app.", { exact: false }).waitFor()
      await page.getByRole("button", { name: "Feedback", exact: true }).click()
      assert.equal(await page.locator("#analysis-results").isVisible(), true)
      await page.getByRole("button", { name: "Upload", exact: true }).click()
      const success = page.waitForResponse((response) => response.url().endsWith("/api/analyze") && response.ok())
      await analyze.click()
      await success
      assert.equal(uploads, 1)
    } finally {
      await page.close()
    }
  })

  test("history uses the selected resume and job, discards stale questions, and explains re-upload after refresh", async () => {
    const page = await browser.newPage()
    try {
      await page.goto(base)
      await page.getByRole("button", { name: "Match to a specific job?" }).click()
      const job = page.getByRole("textbox", { name: "Job description" })
      const fileInput = page.locator("input[type=file]")
      const analyze = page.getByRole("button", { name: "Analyze Resume" })
      const interview = page.getByRole("button", { name: "Generate Interview Questions" })

      for (const [fileName, marker, role] of [["first.pdf", "FIRST_RESUME", "FIRST_ROLE"], ["second.pdf", "SECOND_RESUME", "SECOND_ROLE"]]) {
        await page.getByRole("button", { name: "Upload", exact: true }).click()
        await job.fill(role)
        await page.route("**/api/extract", (route) => route.fulfill({ json: { text: marker } }), { times: 1 })
        await fileInput.setInputFiles({ name: fileName, mimeType: "application/pdf", buffer: normalPdf })
        await analyze.click()
        await page.locator("#analysis-results").waitFor()
      }

      let requestStarted
      const started = new Promise((resolve) => { requestStarted = resolve })
      let releaseRequest
      const release = new Promise((resolve) => { releaseRequest = resolve })
      await page.route("**/api/generate-questions", async (route) => {
        requestStarted()
        await release
        await route.fulfill({ json: { questions: [{ question: "Stale question", category: "Technical", suggested_approach: "Stale answer." }] } }).catch(() => {})
      }, { times: 1 })
      await page.getByRole("button", { name: "Interview", exact: true }).click()
      await interview.click()
      await started

      await page.getByRole("button", { name: "History", exact: true }).click()
      await page.getByText("first.pdf", { exact: true }).click()
      releaseRequest()
      await page.getByRole("button", { name: "Interview", exact: true }).click()
      await interview.click()
      await page.getByText("Question from the first resume and first role", { exact: true }).waitFor()
      assert.equal(await page.getByText("Stale question", { exact: true }).count(), 0)

      await page.reload()
      await page.getByRole("button", { name: "History", exact: true }).click()
      await page.getByText("first.pdf", { exact: true }).click()
      await page.getByRole("button", { name: "Interview", exact: true }).click()
      await page.getByText("Upload or paste this resume again", { exact: false }).waitFor()
      assert.equal(await interview.isEnabled(), false)
      assert.doesNotMatch(await page.evaluate(() => localStorage.getItem("resume-history")), /FIRST_RESUME|SECOND_RESUME/)
    } finally {
      await page.close()
    }
  })

  test("opens the demo without an API call and keeps personal drafts and history separate", async () => {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
    try {
      const apiRequests = []
      page.on("request", (request) => {
        const { pathname } = new URL(request.url())
        if (pathname.startsWith("/api/")) apiRequests.push(pathname)
      })
      await page.goto(base)
      const nav = page.getByRole("navigation", { name: "Resume review" })
      const view = (name) => nav.getByRole("button", { name, exact: true })
      const demo = page.getByRole("button", { name: "Try the demo", exact: true })

      await demo.click()
      await page.getByText("Fictional resume by Jordan Lee", { exact: false }).waitFor()
      const scorecard = page.locator("#analysis-results")
      assert.ok(await scorecard.getByText("74", { exact: true }).isVisible())
      await page.getByText("View sample resume and job description", { exact: true }).click()
      assert.ok(await page.getByRole("heading", { name: "Product Designer at Lumen Studio", exact: true }).isVisible())
      await view("Job match").click()
      assert.ok(await page.getByText("68% match", { exact: true }).isVisible())
      await view("Interview").click()
      assert.ok(await page.getByText("How did you decide what to change in account setup?", { exact: true }).isVisible())
      assert.equal(await page.getByRole("button", { name: "Generate Interview Questions" }).count(), 0)
      assert.deepEqual(apiRequests, [])
      await page.getByRole("button", { name: "Analyze my resume", exact: true }).click()
      await view("History").click()
      assert.ok(await page.getByText("Your completed analyses will appear here.", { exact: true }).isVisible())

      await view("Upload").click()
      await page.getByRole("button", { name: "Paste resume text", exact: true }).click()
      const text = page.getByRole("textbox", { name: "Resume text" })
      await text.fill("A fictional personal draft.")
      await page.getByRole("button", { name: "Analyze Resume", exact: true }).click()
      await scorecard.getByText("70", { exact: true }).waitFor()
      const beforeDemo = await page.evaluate(() => localStorage.getItem("resume-history"))

      await view("Upload").click()
      await demo.click()
      await scorecard.getByText("74", { exact: true }).waitFor()
      await page.getByRole("button", { name: "Back to my review", exact: true }).click()
      await scorecard.getByText("70", { exact: true }).waitFor()
      await view("Upload").click()
      assert.equal(await text.inputValue(), "A fictional personal draft.")
      assert.equal(await page.evaluate(() => localStorage.getItem("resume-history")), beforeDemo)
      assert.deepEqual(apiRequests, ["/api/analyze"])
    } finally {
      await page.close()
    }
  })

  test("uses the blue Scorecard on mobile and keeps the result when changing views or theme", async () => {
    const page = await browser.newPage({ viewport: { width: 320, height: 800 }, colorScheme: "light" })
    try {
      await page.goto(base)
      const nav = page.getByRole("navigation", { name: "Resume review" })
      const view = (name) => nav.getByRole("button", { name, exact: true })
      const checkWidth = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      const settings = page.getByRole("button", { name: "AI Model Settings" })
      await settings.click()
      await page.getByLabel("Provider", { exact: true }).focus()
      assert.ok(await checkWidth())
      await page.keyboard.press("Escape")
      assert.equal(await settings.getAttribute("aria-expanded"), "false")

      await page.getByRole("button", { name: "Paste resume text" }).click()
      await page.getByRole("textbox", { name: "Resume text" }).fill("A fictional resume.")
      await page.getByRole("button", { name: "Match to a specific job?" }).click()
      await page.getByRole("textbox", { name: "Job description" }).fill("A fictional job description.")
      await page.getByRole("button", { name: "Analyze Resume" }).click()
      const scorecard = page.locator("#analysis-results")
      await scorecard.waitFor()
      assert.equal(await view("Feedback").getAttribute("aria-current"), "page")
      assert.ok(await scorecard.getByText("Overall score", { exact: true }).isVisible())
      assert.equal(await scorecard.getByText("Overall score", { exact: true }).evaluate((label) => getComputedStyle(label.parentElement).backgroundColor), "rgb(45, 58, 180)")
      await scorecard.getByText("Experience", { exact: true }).click()
      assert.ok(await scorecard.locator("details[open]").getByText("No specific changes suggested for this section.", { exact: true }).isVisible())
      assert.ok(await checkWidth())

      await view("Job match").click()
      assert.ok(await page.getByText("75% match", { exact: true }).isVisible())
      await page.getByRole("button", { name: "Toggle dark mode" }).click()
      assert.equal(await page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor), "rgb(23, 25, 54)")
      await view("Feedback").click()
      assert.ok(await scorecard.isVisible())
      assert.ok(await checkWidth())
    } finally {
      await page.close()
    }
  })

})
