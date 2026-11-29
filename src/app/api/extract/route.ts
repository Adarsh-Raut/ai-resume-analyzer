import { extractResume } from "@/lib/extract-resume"
import { errorResponse, readUpload } from "@/lib/resume-request"

export async function POST(request: Request) {
  try {
    const formData = await readUpload(request)
    return Response.json({ text: await extractResume(formData.get("file")) })
  } catch (error) {
    return errorResponse(error, "PDF extraction")
  }
}
