"use client"

import { useEffect, useState, useMemo, useRef } from "react"
import { FileUpload } from "@/components/file-upload"
import { AnalysisCard, JobMatchCard } from "@/components/analysis-card"
import { InterviewQuestionsCard } from "@/components/interview-questions-card"
import { ThemeToggle } from "@/components/theme-toggle"
import { HistoryPanel } from "@/components/history-panel"
import { ModelSelector, loadAIConfig } from "@/components/model-selector"
import { MAX_HISTORY_ENTRIES, useAnalysisHistory } from "@/lib/use-analysis-history"
import { useBrowserReady } from "@/lib/use-browser-ready"
import type { HistoryEntry, ResumeAnalysis, InterviewQuestion } from "@/lib/types"
import type { AIConfig } from "@/lib/model-config"
import { demoReview } from "@/lib/demo-review"
import { postResumeRequest } from "@/lib/resume-client"
import { HiOutlineChartBar } from "react-icons/hi2"

type AnalysisSource = File | string

const views = [
  ["upload", "Upload"],
  ["feedback", "Feedback"],
  ["match", "Job match"],
  ["interview", "Interview"],
  ["history", "History"],
] as const

type WorkspaceView = (typeof views)[number][0]

function createHistoryEntry(source: AnalysisSource, analysis: ResumeAnalysis, jobDescription: string): HistoryEntry {
  return {
    id: crypto.randomUUID(),
    fileName: typeof source === "string" ? "Pasted resume" : source.name,
    timestamp: Date.now(),
    analysis,
    jobDescription: jobDescription || undefined,
  }
}

export default function Home() {
  const [demoMode, setDemoMode] = useState(false)
  const [view, setView] = useState<WorkspaceView>("upload")
  const main = useRef<HTMLElement>(null)
  const focusNextView = useRef(false)
  const [activeResult, setActiveResult] = useState<{ entry: HistoryEntry; text: string } | null>(null)
  const [analysisStep, setAnalysisStep] = useState<"reading" | "analyzing" | null>(null)
  const [analysisError, setAnalysisError] = useState("")
  const [jobDescription, setJobDescription] = useState("")
  const [showJdInput, setShowJdInput] = useState(false)
  const [questions, setQuestions] = useState<InterviewQuestion[] | null>(null)
  const [questionsLoading, setQuestionsLoading] = useState(false)
  const [questionsError, setQuestionsError] = useState("")
  const [chosenConfig, setAiConfig] = useState<AIConfig | null>()
  const browserReady = useBrowserReady()
  const savedConfig = useMemo(() => browserReady ? loadAIConfig() : null, [browserReady])
  const aiConfig = chosenConfig === undefined ? savedConfig : chosenConfig
  const { entries, addEntry, removeEntry, clearHistory } = useAnalysisHistory()
  const extracted = useRef<{ file: File; text: string } | null>(null)
  const sessionResumes = useRef(new Map<string, string>())
  const activeAnalysis = useRef<AbortController | null>(null)
  const activeQuestions = useRef<AbortController | null>(null)

  const analysis = demoMode ? demoReview.analysis : activeResult?.entry.analysis
  const resumeText = activeResult?.text
  const loading = analysisStep !== null

  useEffect(() => {
    if (focusNextView.current) {
      focusNextView.current = false
      main.current?.querySelector<HTMLElement>("[data-view-panel]:not([hidden]) h1")?.focus()
    }
  }, [view, demoMode])

  function navigate(nextView: WorkspaceView) {
    if (nextView === "upload" || nextView === "history") setDemoMode(false)
    if (nextView === view) return
    focusNextView.current = true
    setView(nextView)
  }

  function openDemo() {
    setDemoMode(true)
    navigate("feedback")
  }

  function leaveDemo() {
    focusNextView.current = true
    setDemoMode(false)
    navigate(activeResult ? "feedback" : "upload")
  }

  function clearQuestions() {
    activeQuestions.current?.abort()
    activeQuestions.current = null
    setQuestionsLoading(false)
    setQuestions(null)
    setQuestionsError("")
  }

  async function handleAnalyze(source: AnalysisSource) {
    if (activeAnalysis.current) return
    const controller = new AbortController()
    activeAnalysis.current = controller
    const job = jobDescription.trim()
    const cached = extracted.current
    let text = typeof source === "string" ? source.trim() : ""
    if (cached?.file === source) text = cached.text
    setAnalysisError("")

    try {
      if (!text && source instanceof File) {
        setAnalysisStep("reading")
        const form = new FormData()
        form.append("file", source)
        const result = await postResumeRequest<{ text: string }>(
          "/api/extract", form, "We couldn't read this PDF. Try again or paste your resume text.", controller.signal,
        )
        if (controller.signal.aborted) return
        text = result.text
        extracted.current = { file: source, text }
      }

      setAnalysisStep("analyzing")
      const result = await postResumeRequest<{ analysis: ResumeAnalysis }>(
        "/api/analyze", { resumeText: text, jobDescription: job, ...aiConfig },
        "We couldn't analyze your resume. Try again.", controller.signal,
      )
      if (controller.signal.aborted) return

      const entry = createHistoryEntry(source, result.analysis, job)
      const sources = sessionResumes.current
      sources.set(entry.id, text)
      const oldest = sources.keys().next().value
      if (sources.size > MAX_HISTORY_ENTRIES && oldest) sources.delete(oldest)

      clearQuestions()
      setActiveResult({ entry, text })
      addEntry(entry)
      focusNextView.current = true
      setView("feedback")
    } catch (error) {
      if (!controller.signal.aborted && error instanceof Error) setAnalysisError(error.message)
    } finally {
      if (activeAnalysis.current === controller) {
        activeAnalysis.current = null
        setAnalysisStep(null)
      }
    }
  }

  async function handleGenerateQuestions() {
    if (demoMode || !activeResult?.text || activeQuestions.current || activeAnalysis.current) return
    const controller = new AbortController()
    activeQuestions.current = controller
    setQuestionsLoading(true)
    setQuestionsError("")

    try {
      const result = await postResumeRequest<{ questions: InterviewQuestion[] }>(
        "/api/generate-questions", { resumeText: activeResult.text, jobDescription: activeResult.entry.jobDescription, ...aiConfig },
        "We couldn't generate interview questions. Try again.", controller.signal,
      )
      if (!controller.signal.aborted) setQuestions(result.questions)
    } catch (error) {
      if (!controller.signal.aborted && error instanceof Error) setQuestionsError(error.message)
    } finally {
      if (activeQuestions.current === controller) {
        activeQuestions.current = null
        setQuestionsLoading(false)
      }
    }
  }

  function handleSelectHistory(entry: HistoryEntry) {
    activeAnalysis.current?.abort()
    activeAnalysis.current = null
    setAnalysisStep(null)
    setAnalysisError("")
    clearQuestions()
    setActiveResult({ entry, text: sessionResumes.current.get(entry.id) ?? "" })
    navigate("feedback")
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-border">
        <div className="workspace flex min-h-14 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 font-heading text-sm font-extrabold tracking-tight">
            <span className="grid size-7 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground">
              <HiOutlineChartBar aria-hidden className="size-4" />
            </span>
            <span>Resume Analyzer</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <ModelSelector
              config={aiConfig}
              onChange={setAiConfig}
              onClear={() => setAiConfig(null)}
            />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="border-b border-border">
        <nav aria-label="Resume review" className="workspace grid grid-cols-5 sm:flex sm:flex-wrap sm:gap-4">
          {views.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-current={view === key ? "page" : undefined}
              onClick={() => navigate(key)}
              className="min-h-11 border-b-2 border-transparent px-0.5 text-xs font-bold text-muted-foreground hover:text-primary aria-[current=page]:border-primary aria-[current=page]:text-primary sm:px-1 sm:text-sm"
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      <main ref={main} className="workspace flex-1 py-7 sm:py-10">
        {demoMode && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-s-4 border-primary bg-muted px-4 py-2">
            <p className="text-sm"><strong>Demo mode</strong> · Fictional resume by {demoReview.candidate}</p>
            <button type="button" onClick={leaveDemo} className="action-secondary">
              {activeResult ? "Back to my review" : "Analyze my resume"}
            </button>
          </div>
        )}
        <div data-view-panel hidden={view !== "upload"}>
          <FileUpload
            onAnalyze={handleAnalyze}
            onDemo={openDemo}
            step={analysisStep}
            error={analysisError}
            onSourceChange={() => {
              extracted.current = null
              setAnalysisError("")
            }}
            jobDescription={jobDescription}
            showJdInput={showJdInput}
            onToggleJd={() => setShowJdInput(!showJdInput)}
            onJdChange={setJobDescription}
          />
        </div>

        <div data-view-panel hidden={view !== "feedback"}>
          {analysis ? (
            <div className="space-y-5">
              <AnalysisCard key={demoMode ? "demo" : activeResult?.entry.id} analysis={analysis} />
              {demoMode && (
                <details className="workspace-surface">
                  <summary className="cursor-pointer text-sm font-bold text-primary">View sample resume and job description</summary>
                  <div className="mt-4 grid gap-5 text-sm leading-relaxed text-muted-foreground md:grid-cols-2">
                    <div className="space-y-2">
                      <h2 className="font-bold text-foreground">{demoReview.candidate} · Product Designer</h2>
                      {demoReview.resume.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                    </div>
                    <div className="space-y-2">
                      <h2 className="font-bold text-foreground">{demoReview.role}</h2>
                      <p>{demoReview.jobDescription}</p>
                    </div>
                  </div>
                </details>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <h1 tabIndex={-1} className="view-heading">Resume scorecard</h1>
              <p className="workspace-surface text-sm text-muted-foreground">Analyze a resume to see your score and recommended changes.</p>
              <button type="button" className="action-primary" onClick={() => navigate("upload")}>Go to upload</button>
            </div>
          )}
        </div>

        <div data-view-panel hidden={view !== "match"}>
          {analysis ? (
            <JobMatchCard analysis={analysis} sampleRole={demoMode ? demoReview.role : undefined} />
          ) : (
            <div className="space-y-4">
              <h1 tabIndex={-1} className="view-heading">Job match</h1>
              <p className="workspace-surface text-sm text-muted-foreground">Add a job description when you analyze your resume to see how it matches the role.</p>
              <button type="button" className="action-primary" onClick={() => navigate("upload")}>Go to upload</button>
            </div>
          )}
        </div>

        <div data-view-panel hidden={view !== "interview"}>
          <section aria-labelledby="interview-title" className="space-y-5">
            <div>
              <h1 id="interview-title" tabIndex={-1} className="view-heading">Interview Questions</h1>
              <p className="view-subtitle">Practise explaining what you did, how you decided, and what changed.</p>
            </div>
            {demoMode ? (
              <InterviewQuestionsCard key="demo" questions={demoReview.questions} />
            ) : !analysis ? (
              <div className="workspace-surface space-y-3">
                <p className="text-sm text-muted-foreground">Analyze a resume to generate practice questions from your experience.</p>
                <button type="button" onClick={() => navigate("upload")} className="action-primary">Go to upload</button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="workspace-surface space-y-3">
                  {activeResult?.entry.jobDescription && (
                    <p className="text-sm font-bold">Tailored to the job description</p>
                  )}
                  {!resumeText && (
                    <p className="text-sm text-muted-foreground">
                      Upload or paste this resume again to generate interview questions for this saved analysis.
                    </p>
                  )}
                  {questionsError && <p role="alert" className="workspace-alert">{questionsError}</p>}
                  <button
                    type="button"
                    onClick={handleGenerateQuestions}
                    disabled={questionsLoading || loading || !resumeText}
                    className="action-primary"
                  >
                    {questionsLoading ? "Generating interview questions..." : "Generate Interview Questions"}
                  </button>
                  <p role="status" className="sr-only">{questionsLoading ? "Generating interview questions" : questions ? "Interview questions are ready" : ""}</p>
                </div>
                {questions && <InterviewQuestionsCard questions={questions} />}
              </div>
            )}
          </section>
        </div>

        <div data-view-panel hidden={view !== "history"}>
          <HistoryPanel
            entries={entries}
            onSelect={handleSelectHistory}
            onDelete={(id) => {
              sessionResumes.current.delete(id)
              removeEntry(id)
            }}
            onClear={() => {
              sessionResumes.current.clear()
              clearHistory()
            }}
          />
        </div>
      </main>
      <footer className="border-t border-border">
        <div className="workspace py-4 text-xs text-muted-foreground">
          Made by{" "}
          <a href="https://adarshraut.vercel.app" className="font-bold underline underline-offset-4 hover:text-primary">Adarsh Raut</a>
        </div>
      </footer>
    </div>
  )
}
