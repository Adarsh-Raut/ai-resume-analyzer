import { NextResponse } from "next/server"
import { z } from "zod"
import { MAX_JOB_CHARACTERS, MAX_PDF_BYTES, MAX_RESUME_CHARACTERS, PDF_SIZE_MESSAGE, RESUME_LENGTH_MESSAGE } from "./resume-limits"

export class ResumeRequestError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message)
  }
}

export function errorResponse(error: unknown, stage: string) {
  const failure = error instanceof ResumeRequestError
    ? error
    : new ResumeRequestError(500, "UNEXPECTED_ERROR", "Something went wrong. Try again in a moment.")
  const requestId = crypto.randomUUID()

  console.warn("[resume request]", { requestId, stage, code: failure.code, status: failure.status })

  return NextResponse.json({ error: failure.message, code: failure.code, requestId }, { status: failure.status })
}

async function readBody(request: Request, limit: number, sizeMessage: string) {
  const tooLarge = new ResumeRequestError(413, "REQUEST_TOO_LARGE", sizeMessage)
  if (Number(request.headers.get("content-length")) > limit) throw tooLarge
  const reader = request.body?.getReader()
  const chunks: Uint8Array[] = []
  let size = 0

  if (reader) {
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break

        size += value.byteLength
        if (size > limit) {
          await reader.cancel().catch(() => {})
          throw tooLarge
        }
        chunks.push(value)
      }
    } finally {
      reader.releaseLock()
    }
  }

  const body = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new Response(body, { headers: request.headers })
}

export async function readUpload(request: Request) {
  try {
    const body = await readBody(request, MAX_PDF_BYTES + 220_000, PDF_SIZE_MESSAGE)
    return await body.formData()
  } catch (error) {
    if (error instanceof ResumeRequestError) throw error
    throw new ResumeRequestError(400, "INVALID_UPLOAD", "We couldn't read the upload. Choose your PDF and try again.")
  }
}

export async function readResumeJson(request: Request) {
  try {
    // Allow room for JSON escaping of the longest supported text inputs.
    const body = await readBody(request, 350_000, "This request is too large. Shorten your resume or job description.")
    return await body.json()
  } catch (error) {
    if (error instanceof ResumeRequestError) throw error
    throw new ResumeRequestError(400, "INVALID_REQUEST", "We couldn't read your request. Try again.")
  }
}

const resumeOptions = z.object({
  jobDescription: z.string().trim().max(MAX_JOB_CHARACTERS, "Shorten the job description to 12,000 characters or fewer.").optional(),
  provider: z.enum(["groq", "openai", "google", "anthropic"]).optional(),
  apiKey: z.string().trim().max(4096).optional(),
  model: z.string().trim().max(200).optional(),
})

export function readResumeOptions(input: unknown) {
  const result = resumeOptions.safeParse(input)
  if (!result.success) {
    const message = result.error.issues[0]?.path[0] === "jobDescription"
      ? "Use a text job description of 12,000 characters or fewer."
      : "Check the provider, model, and API key in Model Settings."
    throw new ResumeRequestError(400, "INVALID_REQUEST", message)
  }

  const { jobDescription, provider, apiKey, model } = result.data
  if (!provider && !apiKey && !model) return { jobDescription: jobDescription || undefined }
  if (!provider || !model || (!apiKey && provider !== "groq")) {
    throw new ResumeRequestError(400, "MODEL_SETTINGS_REQUIRED", "Choose a model and add its API key in Model Settings.")
  }
  return { jobDescription: jobDescription || undefined, aiConfig: { provider, apiKey: apiKey ?? "", model } }
}

export function readResumeText(input: unknown) {
  if (typeof input !== "string" || !input.trim()) {
    throw new ResumeRequestError(400, "RESUME_TEXT_REQUIRED", "Upload a PDF or paste your resume text to continue.")
  }
  const text = input.trim()
  if (text.length > MAX_RESUME_CHARACTERS) {
    throw new ResumeRequestError(413, "RESUME_TOO_LONG", RESUME_LENGTH_MESSAGE)
  }
  return text
}
