import { generateInterviewQuestions } from "@/lib/ai"
import { errorResponse, readResumeJson, readResumeOptions, readResumeText } from "@/lib/resume-request"

export async function POST(request: Request) {
  let stage = "interview input"
  try {
    const input = await readResumeJson(request)
    const text = readResumeText(input?.resumeText)
    const { jobDescription, aiConfig } = readResumeOptions(input)

    stage = "interview questions"
    const result = await generateInterviewQuestions(text, jobDescription, aiConfig, request.signal)
    return Response.json(result)
  } catch (error) {
    return errorResponse(error, stage)
  }
}
