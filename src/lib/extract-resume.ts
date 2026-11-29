import { getDocument, InvalidPDFException, PasswordException } from "pdfjs-dist/legacy/build/pdf.mjs"
import { ResumeRequestError } from "./resume-request"
import { MAX_PDF_BYTES, MAX_PDF_PAGES, MAX_RESUME_CHARACTERS, PDF_SIZE_MESSAGE, RESUME_LENGTH_MESSAGE } from "./resume-limits"

export async function extractResume(file: FormDataEntryValue | null) {
  if (!(file instanceof File)) {
    throw new ResumeRequestError(400, "PDF_REQUIRED", "Choose a PDF to upload, or paste your resume text.")
  }
  if (!file.size) {
    throw new ResumeRequestError(400, "PDF_EMPTY", "This file is empty. Choose another PDF.")
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new ResumeRequestError(413, "PDF_TOO_LARGE", PDF_SIZE_MESSAGE)
  }

  const data = new Uint8Array(await file.arrayBuffer())
  const header = new TextDecoder().decode(data.subarray(0, 1024))
  if (!header.includes("%PDF-")) {
    const looksLikePdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
    throw looksLikePdf
      ? invalidPdf()
      : new ResumeRequestError(415, "PDF_TYPE", "Choose a PDF, or paste your resume text.")
  }

  const task = getDocument({ data, stopAtErrors: true })
  try {
    const document = await task.promise
    if (document.numPages > MAX_PDF_PAGES) {
      throw new ResumeRequestError(413, "PDF_TOO_MANY_PAGES", "This PDF has more than 25 pages. Upload the pages that contain your resume.")
    }

    const pages: string[] = []
    let characters = 0
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number)
      const { items } = await page.getTextContent()
      const text = items.map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "").join("").trim()
      if (!text) continue

      characters += text.length + (pages.length ? 2 : 0)
      if (characters > MAX_RESUME_CHARACTERS) {
        throw new ResumeRequestError(413, "RESUME_TOO_LONG", RESUME_LENGTH_MESSAGE)
      }
      pages.push(text)
    }

    if (!pages.length) {
      throw new ResumeRequestError(422, "PDF_NO_TEXT", "We couldn't find selectable text. Upload a PDF exported from your editor or paste your resume text.")
    }

    return pages.join("\n\n")
  } catch (error) {
    if (error instanceof PasswordException) {
      throw new ResumeRequestError(422, "PDF_PASSWORD", "This PDF is password-protected. Upload an unlocked copy or paste your resume text.")
    }
    if (error instanceof InvalidPDFException) throw invalidPdf()
    if (error instanceof ResumeRequestError) throw error
    throw new ResumeRequestError(422, "PDF_UNREADABLE", "We couldn't read the text in this PDF. Export a fresh copy or paste your resume text.")
  } finally {
    await task.destroy().catch(() => {})
  }
}

function invalidPdf() {
  return new ResumeRequestError(422, "PDF_INVALID", "We couldn't open this PDF. Export a fresh copy and upload it again.")
}
