import { extractResume } from "@/lib/extract-resume"
import { analyzeResume } from "@/lib/ai"
import { errorResponse, readResumeJson, readResumeOptions, readResumeText, readUpload } from "@/lib/resume-request"

export async function POST(request: Request) {
  let stage = "analysis input"
  try {
    let input
    let text: string
    if (request.headers.get("content-type")?.startsWith("application/json")) {
      input = await readResumeJson(request)
      text = readResumeText(input?.resumeText)
    } else {
      // Keep supporting callers that submit a PDF directly to this endpoint.
      const formData = await readUpload(request)
      input = Object.fromEntries(formData)
      stage = "PDF extraction"
      text = await extractResume(formData.get("file"))
    }

    const { jobDescription, aiConfig } = readResumeOptions(input)
    stage = "analysis"
    const analysis = await analyzeResume(text, jobDescription, aiConfig, request.signal)
    return Response.json({ analysis, text })
  } catch (error) {
    return errorResponse(error, stage)
  }
}
