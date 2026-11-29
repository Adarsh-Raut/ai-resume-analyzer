const fetchUpstream = globalThis.fetch
const attempts = new Map()

globalThis.fetch = async (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input)
  if (url.hostname !== "api.groq.com" || !url.pathname.endsWith("/chat/completions")) {
    return fetchUpstream(input, options)
  }

  const params = JSON.parse(options.body)
  const prompt = params.messages.at(-1).content
  const headers = new Headers(options.headers)
  if (headers.get("authorization") === "Bearer rejected-fixture-key") return providerError(401)
  if (prompt.includes("RATE_LIMIT_FIXTURE")) return providerError(429)
  if (prompt.includes("UNAVAILABLE_FIXTURE")) return providerError(503)
  if (prompt.includes("TIMEOUT_FIXTURE")) {
    await new Promise((resolve, reject) => {
      if (options.signal.aborted) return reject(options.signal.reason)
      options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true })
    })
  }
  if (prompt.includes("RECOVERABLE_FIXTURE") || prompt.includes("INVALID_OUTPUT_ONCE")) {
    const count = (attempts.get(prompt) ?? 0) + 1
    attempts.set(prompt, count)
    if (count === 1 && prompt.includes("RECOVERABLE_FIXTURE")) return providerError(503)
    if (count === 1) return completion("unexpected prose", params.model)
  }
  if (prompt.includes("INVALID_OUTPUT_FIXTURE")) return completion("unexpected prose", params.model)

  if (prompt.includes("You are an interview coach.")) {
    return completion(JSON.stringify({
      questions: [ {
        question: prompt.includes("FIRST_RESUME") && !prompt.includes("SECOND_RESUME") && prompt.includes("FIRST_ROLE")
          ? "Question from the first resume and first role"
          : "Question from the selected resume",
        category: "Technical",
        suggested_approach: "Use a specific example.",
      } ],
    }), params.model)
  }

  const section = { score: 70, issues: [], suggestions: [] }
  return completion(JSON.stringify({
    overall_score: 70,
    sections: Object.fromEntries(["formatting", "summary", "experience", "skills", "education"].map(key => [key, section])),
    top_improvements: ["Add one achievement with a measurable result."],
    job_match_score: 75,
    missing_keywords: [],
    tailored_suggestions: [],
  }), params.model)
}

function completion(content, model) {
  return Response.json({
    id: "fixture",
    model,
    choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
  })
}

function providerError(status) {
  return Response.json({ error: { message: "Fixture provider error", type: "fixture" } }, { status })
}
