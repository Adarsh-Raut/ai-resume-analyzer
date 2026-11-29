export type AIProvider = "groq" | "openai" | "google" | "anthropic"

export interface AIConfig {
  provider: AIProvider
  apiKey: string
  model: string
}

export const PROVIDER_DEFAULTS: Record<AIProvider, { models: string[]; defaultModel: string; label: string }> = {
  groq: {
    models: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.6-27b"],
    defaultModel: "openai/gpt-oss-120b",
    label: "Groq",
  },
  openai: {
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
    defaultModel: "gpt-4o",
    label: "OpenAI",
  },
  google: {
    models: ["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"],
    defaultModel: "gemini-2.0-flash",
    label: "Google",
  },
  anthropic: {
    models: ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest", "claude-3-opus-latest"],
    defaultModel: "claude-3-5-sonnet-latest",
    label: "Anthropic",
  },
}
