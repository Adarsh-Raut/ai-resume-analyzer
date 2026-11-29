import { APICallError, LoadAPIKeyError, RetryError, generateText } from "ai"
import { createGroq } from "@ai-sdk/groq"
import { createOpenAI } from "@ai-sdk/openai"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { createAnthropic } from "@ai-sdk/anthropic"
import { z } from "zod"

import { PROVIDER_DEFAULTS, type AIConfig } from "./model-config"
import { ResumeRequestError } from "./resume-request"

const interviewQuestionSchema = z.object({
  question: z.string(),
  category: z.string(),
  suggested_approach: z.string(),
})

const interviewQuestionsSchema = z.object({
  questions: z.array(interviewQuestionSchema).min(1),
})

const sectionSchema = z.object({
  score: z.number().min(0).max(100),
  issues: z.array(z.string()),
  suggestions: z.array(z.string()),
})

const analysisSchema = z.object({
  overall_score: z.number().min(0).max(100),
  sections: z.object({
    formatting: sectionSchema,
    summary: sectionSchema,
    experience: sectionSchema,
    skills: sectionSchema,
    education: sectionSchema,
  }),
  top_improvements: z.array(z.string()),
})

const analysisWithJdSchema = analysisSchema.extend({
  job_match_score: z.number().min(0).max(100),
  missing_keywords: z.array(z.string()),
  tailored_suggestions: z.array(z.string()),
})

function sanitizeJsonStrings(str: string): string {
  let out = ""
  let inString = false
  let escaped = false
  for (const ch of str) {
    if (inString && !escaped && ch === '"') {
      inString = false
      out += ch
      continue
    }
    if (inString && !escaped && ch === "\\") {
      escaped = true
      out += ch
      continue
    }
    escaped = false
    if (!inString && ch === '"') {
      inString = true
      out += ch
      continue
    }
    if (inString && ch < " ") {
      if (ch === "\n") out += "\\n"
      else if (ch === "\r") out += "\\r"
      else if (ch === "\t") out += "\\t"
      continue
    }
    out += ch
  }
  return out
}

function parseModelJson(str: string): unknown {
  const trimmed = str.trim()
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
    return typeof parsed === "string" ? parseModelJson(parsed) : parsed
  } catch {
    // fall through to cleanup heuristics
  }

  let cleaned = trimmed
  cleaned = cleaned.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "")
  if (cleaned.startsWith('"') && cleaned.endsWith('"')) {
    try {
      parsed = JSON.parse(JSON.parse(cleaned))
      return typeof parsed === "string" ? parseModelJson(parsed) : parsed
    } catch {
      cleaned = cleaned.slice(1, -1)
    }
  }
  return JSON.parse(sanitizeJsonStrings(cleaned))
}

function getModel(config?: AIConfig) {
  switch (config?.provider) {
    case "openai":
      return createOpenAI({ apiKey: config.apiKey })(config.model)
    case "google":
      return createGoogleGenerativeAI({ apiKey: config.apiKey })(config.model)
    case "anthropic":
      return createAnthropic({ apiKey: config.apiKey })(config.model)
    default:
      return createGroq({ apiKey: config?.apiKey || process.env.GROQ_API_KEY })(
        config?.model || PROVIDER_DEFAULTS.groq.defaultModel,
      )
  }
}

async function generateResumeText(prompt: string, config?: AIConfig, requestSignal?: AbortSignal) {
  const deadline = AbortSignal.timeout(35_000)
  const abortSignal = requestSignal ? AbortSignal.any([requestSignal, deadline]) : deadline
  try {
    const { text } = await generateText({
      model: getModel(config),
      prompt,
      abortSignal,
      maxRetries: 1,
    })
    return text
  } catch (error) {
    if (deadline.aborted) {
      throw new ResumeRequestError(504, "PROVIDER_TIMEOUT", "The AI provider took too long. Try again.")
    }
    if (requestSignal?.aborted) {
      throw new ResumeRequestError(499, "REQUEST_CANCELLED", "This request was cancelled.")
    }
    const cause = RetryError.isInstance(error) ? error.lastError : error
    const status = APICallError.isInstance(cause) ? cause.statusCode : undefined

    if (status === 401 || status === 403 || LoadAPIKeyError.isInstance(cause)) {
      throw config?.apiKey
        ? new ResumeRequestError(422, "PROVIDER_KEY_REJECTED", "Your AI provider rejected the API key. Check it in Model Settings and try again.")
        : new ResumeRequestError(503, "PROVIDER_UNAVAILABLE", "The default AI provider is unavailable. Try again later or use your own key in Model Settings.")
    }
    if (status === 429) {
      throw new ResumeRequestError(429, "PROVIDER_RATE_LIMIT", "The AI provider is limiting requests. Wait a little and try again.")
    }
    if (status === 404 || status === 400) {
      throw new ResumeRequestError(422, "PROVIDER_REQUEST_REJECTED", "The AI provider couldn’t use this model or request. Try another model in Model Settings.")
    }
    throw new ResumeRequestError(502, "PROVIDER_UNAVAILABLE", "The AI provider couldn’t complete the request. Try again in a moment.")
  }
}

function validateModelOutput<T>(content: string, schema: z.ZodType<T>) {
  try {
    return schema.parse(parseModelJson(content))
  } catch {
    throw new ResumeRequestError(502, "PROVIDER_INVALID_RESPONSE", "The AI provider returned an incomplete result. Try again or choose another model.")
  }
}

export async function generateInterviewQuestions(text: string, jobDescription?: string, aiConfig?: AIConfig, signal?: AbortSignal) {
  const jdSection = jobDescription?.trim()
    ? `Tailor the questions to the following job description (focus on skills, responsibilities, and challenges mentioned):
${jobDescription}`
    : ""

  const content = await generateResumeText(`You are an interview coach. Based on the following resume, generate a diverse set of interview questions that the candidate should prepare for. Include a mix of behavioral, experience-based, and skill-focused questions.

Return ONLY valid JSON (no markdown, no code fences) with this exact structure:
{
  "questions": [
    {
      "question": "the interview question",
      "category": "category label (e.g. Technical, Behavioral, Experience, Leadership, Problem-solving)",
      "suggested_approach": "concise talking points or framework for answering"
    }
  ]
}

Generate 6-10 questions.
${jdSection}

Resume:
${text}`, aiConfig, signal)

  return validateModelOutput(content, interviewQuestionsSchema)
}

export async function analyzeResume(text: string, jobDescription?: string, aiConfig?: AIConfig, signal?: AbortSignal) {
  const withJd = !!jobDescription?.trim()

  const schemaPrompt = withJd
    ? `{
  "overall_score": 0-100,
  "sections": {
    "formatting": { "score": 0-100, "issues": [...], "suggestions": [...] },
    "summary": { "score": 0-100, "issues": [...], "suggestions": [...] },
    "experience": { "score": 0-100, "issues": [...], "suggestions": [...] },
    "skills": { "score": 0-100, "issues": [...], "suggestions": [...] },
    "education": { "score": 0-100, "issues": [...], "suggestions": [...] }
  },
  "top_improvements": ["...", "...", "..."],
  "job_match_score": 0-100,
  "missing_keywords": ["...", "..."],
  "tailored_suggestions": ["...", "...", "..."]
}`
    : `{
  "overall_score": 0-100,
  "sections": {
    "formatting": { "score": 0-100, "issues": [...], "suggestions": [...] },
    "summary": { "score": 0-100, "issues": [...], "suggestions": [...] },
    "experience": { "score": 0-100, "issues": [...], "suggestions": [...] },
    "skills": { "score": 0-100, "issues": [...], "suggestions": [...] },
    "education": { "score": 0-100, "issues": [...], "suggestions": [...] }
  },
  "top_improvements": ["...", "...", "..."]
}`

  const jdSection = withJd
    ? `Also analyze how well this resume matches the following job description. Include:
- job_match_score: 0-100 score of how well the resume fits this specific role
- missing_keywords: array of important skills or keywords from the job description that are missing from the resume
- tailored_suggestions: array of specific changes to make the resume more competitive for this role

Job description:
${jobDescription}`
    : ""

  const content = await generateResumeText(`You are a professional resume reviewer. Analyze this resume text and return ONLY valid JSON (no markdown, no code fences) with this exact structure:
${schemaPrompt}

Resume text:
${text}
${jdSection}`, aiConfig, signal)

  return withJd ? validateModelOutput(content, analysisWithJdSchema) : validateModelOutput(content, analysisSchema)
}
