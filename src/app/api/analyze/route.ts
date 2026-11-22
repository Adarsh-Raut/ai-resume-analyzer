import { NextRequest, NextResponse } from "next/server"
import PDFParser from "pdf2json"
import { analyzeResume } from "@/lib/ai"
import type { AIConfig } from "@/lib/ai"

function parsePdf(buffer: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const parser = new PDFParser()
    parser.on("pdfParser_dataReady", (data: { Pages: { Texts: { R: { T: string }[] }[] }[] }) => {
      try {
        // pdf2json leaves a literal "%" (e.g. "35%") unescaped, which makes decodeURIComponent throw
        const decode = (s: string) => {
          try {
            return decodeURIComponent(s)
          } catch {
            return decodeURIComponent(s.replace(/%(?![0-9a-fA-F]{2})/g, "%25"))
          }
        }
        const text = data.Pages.map((page) =>
          page.Texts.map((t) => decode(t.R[0].T)).join(" ")
        ).join("\n\n")
        // Insert spaces between words that are glued together (e.g. "Developerwith" -> "Developer with")
        const spaced = text.replace(/([a-z,.'"])([A-Z])/g, "$1 $2")
        // Insert space between digits and letters (e.g. "1.5years" -> "1.5 years")
        const final = spaced.replace(/(\d)([a-zA-Z])/g, "$1 $2").replace(/([a-zA-Z])(\d)/g, "$1 $2")
        resolve(final)
      } catch (err) {
        reject(err)
      }
    })
    parser.on("pdfParser_dataError", (errMsg: Error | { parserError: Error }) => reject("parserError" in errMsg ? errMsg.parserError : errMsg))
    parser.parseBuffer(buffer)
  })
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null
    const jobDescription = formData.get("jobDescription") as string | null
    const provider = formData.get("provider") as string | null
    const apiKey = formData.get("apiKey") as string | null
    const model = formData.get("model") as string | null

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF files are supported" }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    let text: string

    try {
      text = await parsePdf(buffer)
    } catch (error) {
      console.error("PDF parse error:", error)
      return NextResponse.json({ error: "Failed to parse PDF" }, { status: 400 })
    }

    if (!text.trim()) {
      return NextResponse.json({ error: "No text found in PDF" }, { status: 400 })
    }

    let aiConfig: AIConfig | undefined
    if (provider && apiKey && model) {
      aiConfig = { provider: provider as AIConfig["provider"], apiKey, model }
    }

    const analysis = await analyzeResume(text, jobDescription || undefined, aiConfig)

    return NextResponse.json({ analysis, text })
  } catch (error) {
    console.error("Analysis error:", error)
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 })
  }
}
