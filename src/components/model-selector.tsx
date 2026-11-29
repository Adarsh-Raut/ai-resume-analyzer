"use client"

import { useState, useRef, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { HiCog6Tooth, HiCheck } from "react-icons/hi2"
import { PROVIDER_DEFAULTS } from "@/lib/model-config"
import type { AIProvider, AIConfig } from "@/lib/model-config"

interface ModelSelectorProps {
  config: AIConfig | null
  onChange: (config: AIConfig) => void
  onClear: () => void
}

const STORAGE_KEY = "ai-config"

export function loadAIConfig(): AIConfig | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const config = raw ? JSON.parse(raw) : null
    if (!config || !Object.hasOwn(PROVIDER_DEFAULTS, config.provider)) return null
    if (typeof config.model !== "string" || typeof config.apiKey !== "string") return null
    return config as AIConfig
  } catch {
    return null
  }
}

function saveAIConfig(config: AIConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
  } catch {
    // The settings still work for this session when browser storage is unavailable.
  }
}

export function ModelSelector({ config, onChange, onClear }: ModelSelectorProps) {
  const [open, setOpen] = useState(false)
  const [provider, setProvider] = useState<AIProvider>(config?.provider || "groq")
  const [model, setModel] = useState(config?.model || PROVIDER_DEFAULTS[config?.provider || "groq"].defaultModel)
  const [apiKey, setApiKey] = useState(config?.apiKey || "")
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  function toggleSettings() {
    if (!open) {
      const currentProvider = config?.provider ?? "groq"
      setProvider(currentProvider)
      setModel(config?.model ?? PROVIDER_DEFAULTS[currentProvider].defaultModel)
      setApiKey(config?.apiKey ?? "")
    }
    setOpen(!open)
  }

  function handleProviderChange(newProvider: AIProvider) {
    setProvider(newProvider)
    const defaults = PROVIDER_DEFAULTS[newProvider]
    setModel(defaults.defaultModel)
  }

  function handleApply() {
    const cfg: AIConfig = { provider, apiKey: apiKey.trim(), model }
    saveAIConfig(cfg)
    onChange(cfg)
    setOpen(false)
  }

  function handleClear() {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Reset the current session even when browser storage is unavailable.
    }
    onClear()
    setOpen(false)
  }

  const isGroqDefault = !config && provider === "groq"

  return (
    <div
      ref={ref}
      className="relative"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false)
          trigger.current?.focus()
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        onClick={toggleSettings}
        className="relative flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-primary hover:bg-muted"
        aria-expanded={open}
        aria-label="AI Model Settings"
        title="AI Model Settings"
      >
        <HiCog6Tooth className="h-5 w-5" />
        {config && (
          <span className="hidden sm:inline text-xs">
            {PROVIDER_DEFAULTS[config.provider]?.label || config.provider}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="workspace-surface absolute end-0 top-full z-10 mt-2 w-[min(20rem,calc(100vw-5.25rem))] origin-top-right shadow-lg"
          >
            <h3 className="mb-4 font-heading text-base font-extrabold">
              AI Model Settings
            </h3>

            <div className="space-y-3">
              <div>
                <label htmlFor="ai-provider" className="mb-1.5 block text-xs font-bold text-muted-foreground">
                  Provider
                </label>
                <select
                  id="ai-provider"
                  value={provider}
                  onChange={(e) => handleProviderChange(e.target.value as AIProvider)}
                  className="workspace-field"
                >
                  {Object.entries(PROVIDER_DEFAULTS).map(([key, p]) => (
                    <option key={key} value={key}>{p.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ai-model" className="mb-1.5 block text-xs font-bold text-muted-foreground">
                  Model
                </label>
                <select
                  id="ai-model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="workspace-field"
                >
                  {PROVIDER_DEFAULTS[provider].models.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ai-key" className="mb-1.5 block text-xs font-bold text-muted-foreground">
                  API Key
                </label>
                <input
                  id="ai-key"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={provider === "groq" ? "Optional — uses GROQ_API_KEY env var" : "sk-..."}
                  className="workspace-field"
                />
                {isGroqDefault && !apiKey && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Leave empty to use the server&apos;s default key
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <button
                onClick={handleApply}
                disabled={provider !== "groq" && !apiKey.trim()}
                className="action-primary flex-1"
              >
                Apply
              </button>
              {config && (
                <button
                  onClick={handleClear}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-500 transition-colors hover:border-rose-200 hover:text-rose-600 dark:border-slate-600 dark:text-slate-400 dark:hover:border-rose-700 dark:hover:text-rose-400"
                >
                  Reset
                </button>
              )}
            </div>

            {config && (
              <div className="mt-3 flex items-center gap-1.5 text-xs wrap-anywhere text-primary">
                <HiCheck className="h-3.5 w-3.5" />
                Using {PROVIDER_DEFAULTS[config.provider]?.label || config.provider} · {config.model}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
