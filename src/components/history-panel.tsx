import type { HistoryEntry } from "@/lib/types"
import { HiOutlineDocumentText, HiOutlineTrash } from "react-icons/hi2"

interface HistoryPanelProps {
  entries: HistoryEntry[]
  onSelect: (entry: HistoryEntry) => void
  onDelete: (id: string) => void
  onClear: () => void
}

const historyDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })

export function HistoryPanel({ entries, onSelect, onDelete, onClear }: HistoryPanelProps) {
  return (
    <section aria-labelledby="history-title" className="space-y-5">
      <div>
        <h1 id="history-title" tabIndex={-1} className="view-heading">Previous analyses</h1>
        <p className="view-subtitle">Reopen feedback saved in this browser.</p>
      </div>
      {!entries.length ? (
        <p className="workspace-surface text-sm text-muted-foreground">Your completed analyses will appear here.</p>
      ) : (
        <div className="workspace-surface">
          <ul className="divide-y divide-border">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-center gap-2 py-2">
                <button
                  type="button"
                  onClick={() => onSelect(entry)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-sm px-1 text-start hover:bg-muted"
                >
                  <HiOutlineDocumentText aria-hidden className="size-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold wrap-anywhere">{entry.fileName}</span>
                    <span className="block text-xs text-muted-foreground">
                      <time dateTime={new Date(entry.timestamp).toISOString()}>{historyDate.format(entry.timestamp)}</time>
                      {entry.jobDescription && " · with job match"}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-xs tabular-nums">{entry.analysis.overall_score}/100</span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${entry.fileName} from history`}
                  onClick={() => onDelete(entry.id)}
                  className="grid size-11 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <HiOutlineTrash aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onClear} className="action-secondary mt-2 text-destructive">Clear all history</button>
        </div>
      )}
    </section>
  )
}
