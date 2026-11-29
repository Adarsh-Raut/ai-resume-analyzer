import { PDF_SIZE_MESSAGE } from "./resume-limits"

export async function postResumeRequest<T>(url: string, payload: FormData | object, fallback: string, signal?: AbortSignal): Promise<T> {
  const deadline = AbortSignal.timeout(55_000)
  const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline
  const isUpload = payload instanceof FormData

  let response: Response
  try {
    response = await fetch(url, {
      method: "POST",
      headers: isUpload ? undefined : { "Content-Type": "application/json" },
      body: isUpload ? payload : JSON.stringify(payload),
      signal: requestSignal,
    })
  } catch {
    throw new Error(deadline.aborted
      ? "This took too long. Try again."
      : "We couldn't reach the app. Check your connection and try again.")
  }

  const data = await response.json().catch(() => null)
  if (response.ok && data) return data as T
  if (typeof data?.error === "string" && typeof data.code === "string" && typeof data.requestId === "string") {
    throw new Error(data.error)
  }
  if (response.status === 413 && isUpload) throw new Error(PDF_SIZE_MESSAGE)
  if (response.status === 504 || deadline.aborted) throw new Error("This took too long. Try again.")
  throw new Error(fallback)
}
