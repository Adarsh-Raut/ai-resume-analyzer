"use client"

import { useState } from "react"
import { useDropzone, type FileRejection } from "react-dropzone"
import { cn } from "@/lib/utils"
import { MAX_JOB_CHARACTERS, MAX_PDF_BYTES, MAX_RESUME_CHARACTERS, PDF_SIZE_MESSAGE } from "@/lib/resume-limits"
import { HiArrowPath, HiDocumentText, HiCloudArrowUp, HiBriefcase, HiChevronDown } from "react-icons/hi2"

interface FileUploadProps {
  onAnalyze: (source: File | string) => Promise<void>
  onDemo: () => void
  step: "reading" | "analyzing" | null
  error: string
  onSourceChange: () => void
  jobDescription: string
  showJdInput: boolean
  onToggleJd: () => void
  onJdChange: (value: string) => void
}

function rejectionMessage(rejections: FileRejection[]) {
  const codes = rejections.flatMap(({ errors }) => errors.map(({ code }) => code))
  if (codes.includes("too-many-files")) return "Choose one PDF at a time."
  if (codes.includes("file-too-large")) return PDF_SIZE_MESSAGE
  return "Choose a PDF, or paste your resume text."
}

export function FileUpload({ onAnalyze, onDemo, step, error, onSourceChange, jobDescription, showJdInput, onToggleJd, onJdChange }: FileUploadProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pasteMode, setPasteMode] = useState(false)
  const [pastedText, setPastedText] = useState("")
  const [uploadError, setUploadError] = useState("")
  const loading = step !== null
  const visibleError = uploadError || error
  const source = pasteMode ? pastedText.trim() : file
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop(accepted, rejected) {
      onSourceChange()
      setFile(null)
      if (rejected.length) {
        setUploadError(rejectionMessage(rejected))
      } else if (accepted[0]?.size === 0) {
        setUploadError("This file is empty. Choose another PDF.")
      } else if (accepted[0]) {
        setUploadError("")
        setFile(accepted[0])
      }
    },
    accept: { "application/pdf": [".pdf"] },
    multiple: false,
    maxSize: MAX_PDF_BYTES,
    disabled: loading,
  })

  return (
    <section aria-labelledby="upload-title" className="space-y-5">
      <div>
        <h1 id="upload-title" tabIndex={-1} className="view-heading">See where your resume stands.</h1>
        <p className="view-subtitle">Upload a PDF or paste your resume for section-by-section feedback and clear next steps.</p>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          {pasteMode ? (
            <div className="workspace-surface space-y-2 border-s-4 border-s-primary">
              <label htmlFor="resume-text" className="block font-bold">Resume text</label>
              <textarea
                id="resume-text"
                value={pastedText}
                onChange={(event) => {
                  setPastedText(event.target.value)
                  onSourceChange()
                }}
                maxLength={MAX_RESUME_CHARACTERS}
                rows={7}
                disabled={loading}
                aria-describedby={visibleError ? "resume-upload-error" : undefined}
                className="workspace-field"
              />
            </div>
          ) : (
            <div
              {...getRootProps({
                role: "button",
                "aria-label": "Choose resume PDF",
                "aria-disabled": loading,
                "aria-describedby": visibleError ? "resume-upload-error" : "resume-file-limit",
              })}
              className={cn(
                "workspace-surface min-h-38 cursor-pointer space-y-2 border-dashed border-primary border-s-4 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary",
                isDragActive && "bg-muted",
                loading && "opacity-60",
              )}
            >
              <input {...getInputProps()} />
              {file ? (
                <HiDocumentText aria-hidden className="size-5 text-primary" />
              ) : (
                <HiCloudArrowUp aria-hidden className="size-5 text-primary" />
              )}
              <p className="font-heading text-lg font-extrabold wrap-anywhere">
                {file ? file.name : isDragActive ? "Drop your resume here" : "Upload a PDF"}
              </p>
              <p id="resume-file-limit" className="text-sm text-muted-foreground">
                {file ? `${(file.size / 1_000_000).toFixed(2)} MB · Click to change file` : "Drag and drop or browse · 4 MB and 25 pages maximum"}
              </p>
            </div>
          )}

          {visibleError && <p id="resume-upload-error" role="alert" className="workspace-alert">{visibleError}</p>}

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setPasteMode(!pasteMode)
              setUploadError("")
              onSourceChange()
            }}
            className="action-secondary"
          >
            {pasteMode ? "Upload a PDF instead" : "Paste resume text"}
          </button>
        </div>

        <div className="workspace-surface min-w-0">
          <button
            type="button"
            aria-expanded={showJdInput}
            aria-controls="job-description-panel"
            onClick={onToggleJd}
            className="flex min-h-11 w-full items-center gap-2 text-start text-sm font-bold text-primary"
          >
            <HiBriefcase aria-hidden className="size-4 shrink-0" />
            <span>Match to a specific job?</span>
            <HiChevronDown aria-hidden className={cn("ms-auto size-4 shrink-0", showJdInput && "rotate-180")} />
          </button>
          <div id="job-description-panel" hidden={!showJdInput} className="space-y-2">
            <label htmlFor="job-description" className="block text-sm font-bold">Job description</label>
            <textarea
              id="job-description"
              disabled={loading}
              maxLength={MAX_JOB_CHARACTERS}
              value={jobDescription}
              onChange={(event) => onJdChange(event.target.value)}
              placeholder="Paste the job description here"
              rows={5}
              className="workspace-field"
            />
          </div>
          {!showJdInput && (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Optional. Add the posting to see how your resume matches the role.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => source && onAnalyze(source)} disabled={!source || loading} className="action-primary">
          {loading && <HiArrowPath aria-hidden className="size-4 motion-safe:animate-spin" />}
          Analyze Resume
        </button>
        <button type="button" onClick={onDemo} disabled={loading} className="action-secondary">
          Try the demo
        </button>
        <p role="status" className="text-sm text-muted-foreground">
          {step === "reading" ? "Reading your PDF…" : step === "analyzing" ? "Analyzing your resume…" : ""}
        </p>
      </div>
    </section>
  )
}
