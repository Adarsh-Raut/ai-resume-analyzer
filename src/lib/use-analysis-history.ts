"use client"

import { useState, useMemo, useRef } from "react"
import type { HistoryEntry } from "@/lib/types"
import { useBrowserReady } from "./use-browser-ready"

const STORAGE_KEY = "resume-history"
export const MAX_HISTORY_ENTRIES = 10

function loadEntries(): HistoryEntry[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const entries = JSON.parse(raw)
    return Array.isArray(entries) ? entries.slice(0, MAX_HISTORY_ENTRIES) : []
  } catch {
    return []
  }
}

function saveEntries(entries: HistoryEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // localStorage full or unavailable
  }
}

export function useAnalysisHistory() {
  const [editedEntries, setEntries] = useState<HistoryEntry[] | null>(null)
  const browserReady = useBrowserReady()
  const savedEntries = useMemo(() => browserReady ? loadEntries() : [], [browserReady])
  const entries = editedEntries ?? savedEntries
  const edits = useRef<HistoryEntry[] | null>(null)

  function updateEntries(update: (current: HistoryEntry[]) => HistoryEntry[]) {
    const next = update(edits.current ?? savedEntries)
    edits.current = next
    setEntries(next)
    saveEntries(next)
  }

  return {
    entries,
    addEntry: (entry: HistoryEntry) => updateEntries((current) => [entry, ...current].slice(0, MAX_HISTORY_ENTRIES)),
    removeEntry: (id: string) => updateEntries((current) => current.filter((entry) => entry.id !== id)),
    clearHistory: () => updateEntries(() => []),
  }
}
