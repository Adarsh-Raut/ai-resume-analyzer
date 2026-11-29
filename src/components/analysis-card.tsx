import type { ResumeAnalysis } from "@/lib/types"
import { scoreLabel, sectionLabel } from "@/lib/score-utils"
import { HiChevronDown } from "react-icons/hi2"

interface AnalysisCardProps {
  analysis: ResumeAnalysis
}

const scoreNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })

function ScoreTrack({ score }: { score: number }) {
  return (
    <span className="score-track block" aria-hidden="true">
      <span style={{ width: `${score}%` }} />
    </span>
  )
}

export function AnalysisCard({ analysis }: AnalysisCardProps) {
  const sections = Object.entries(analysis.sections)
  const [lowest] = [...sections].sort((a, b) => a[1].score - b[1].score)
  const hasLowerSection = lowest && sections.some(([, section]) => section.score > lowest[1].score)

  return (
    <section id="analysis-results" aria-labelledby="feedback-title" className="space-y-5">
      <div>
        <h1 id="feedback-title" tabIndex={-1} className="view-heading">Resume scorecard</h1>
        <p className="view-subtitle">Open any section to see where it can improve.</p>
      </div>

      <div className="grid items-stretch gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,5fr)]">
        <div className="flex min-h-52 flex-col justify-between gap-4 bg-[#2d3ab4] p-5 text-[#f5f6ff] sm:p-7">
          <p className="font-mono text-xs tracking-wide text-[#e1e7ff]">Overall score</p>
          <p className="whitespace-nowrap">
            <strong className="font-heading text-[clamp(3.5rem,10vw,7.8rem)] leading-[0.92] font-extrabold tracking-[-0.09em]">{scoreNumber.format(analysis.overall_score)}</strong>
            <span className="ms-2 text-sm text-[#e1e7ff]">/ 100</span>
          </p>
          <p className="text-sm leading-relaxed">
            {hasLowerSection ? `${sectionLabel(lowest[0])} has the most room to improve.` : scoreLabel(analysis.overall_score)}
          </p>
        </div>

        <div className="workspace-surface grid content-start gap-1">
          {sections.map(([key, section]) => (
            <details key={key} className="group">
              <summary className="grid min-h-11 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-1.5 text-sm [&::-webkit-details-marker]:hidden">
                <strong>{sectionLabel(key)}</strong>
                <span className="flex items-center gap-1 whitespace-nowrap font-mono text-xs tabular-nums">
                  {scoreNumber.format(section.score)}/100
                  <HiChevronDown aria-hidden className="size-4 text-muted-foreground group-open:rotate-180" />
                </span>
                <span className="col-span-full"><ScoreTrack score={section.score} /></span>
              </summary>
              <div className="space-y-3 pt-1 pb-3 text-sm text-muted-foreground">
                <FeedbackList title="Issues" items={section.issues} />
                <FeedbackList title="Suggestions" items={section.suggestions} />
                {section.issues.length === 0 && section.suggestions.length === 0 && (
                  <p>No specific changes suggested for this section.</p>
                )}
              </div>
            </details>
          ))}
        </div>
      </div>

      {analysis.top_improvements.length > 0 && (
        <section aria-labelledby="improvements-title" className="space-y-3">
          <h2 id="improvements-title" className="font-heading text-lg font-extrabold">What to do next</h2>
          <ol className="grid gap-3 md:grid-cols-3">
            {analysis.top_improvements.map((item, index) => (
              <li key={index} className="border-t-2 border-primary pt-2 text-sm leading-relaxed font-bold break-words">{item}</li>
            ))}
          </ol>
        </section>
      )}
    </section>
  )
}

function FeedbackList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null

  return (
    <div>
      <p className="font-bold text-foreground">{title}</p>
      <ul className="mt-1 list-disc space-y-1 ps-5 break-words">
        {items.map((item, index) => <li key={index}>{item}</li>)}
      </ul>
    </div>
  )
}

export function JobMatchCard({ analysis, sampleRole }: AnalysisCardProps & { sampleRole?: string }) {
  const { job_match_score: score, missing_keywords: keywords, tailored_suggestions: suggestions } = analysis

  return (
    <section aria-labelledby="job-match-title" className="space-y-5">
      <div>
        <h1 id="job-match-title" tabIndex={-1} className="view-heading">Job match</h1>
        <p className="view-subtitle">{sampleRole ?? "See how your resume aligns with the job description you supplied."}</p>
      </div>
      {score === undefined ? (
        <p className="workspace-surface text-sm text-muted-foreground">Add a job description from Upload and run an analysis to see your match.</p>
      ) : (
        <>
          <div className="workspace-surface space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-heading text-lg font-extrabold">Match with the role</h2>
              <strong className="font-mono text-sm tabular-nums">{scoreNumber.format(score)}% match</strong>
            </div>
            <ScoreTrack score={score} />
            <p className="text-sm text-muted-foreground">{sampleRole ? "This score compares the sample resume with the sample job description." : "This score reflects the job description you entered."}</p>
          </div>

          {(!!keywords?.length || !!suggestions?.length) && (
            <div className="grid gap-4 md:grid-cols-2">
              {!!keywords?.length && (
                <section className="workspace-surface space-y-3">
                  <h2 className="font-heading text-lg font-extrabold">Missing keywords</h2>
                  <ul className="flex flex-wrap gap-2">
                    {keywords.map((keyword, index) => (
                      <li key={index} className="rounded-sm bg-muted px-2 py-1 text-xs font-bold break-words">{keyword}</li>
                    ))}
                  </ul>
                </section>
              )}
              {!!suggestions?.length && (
                <section className="workspace-surface space-y-3">
                  <h2 className="font-heading text-lg font-extrabold">Tailored suggestions</h2>
                  <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed break-words text-muted-foreground">
                    {suggestions.map((suggestion, index) => <li key={index}>{suggestion}</li>)}
                  </ul>
                </section>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
