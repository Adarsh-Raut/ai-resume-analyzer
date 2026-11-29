import type { InterviewQuestion } from "@/lib/types"
import { HiChevronDown } from "react-icons/hi2"

interface InterviewQuestionsCardProps {
  questions: InterviewQuestion[]
}

export function InterviewQuestionsCard({ questions }: InterviewQuestionsCardProps) {
  return (
    <div className="workspace-surface divide-y divide-border">
      {questions.map((question, index) => (
        <details key={index} className="group py-2" open={index === 0 ? true : undefined}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1 space-y-1">
              <span className="block text-xs font-bold text-primary">{question.category}</span>
              <span className="block text-sm leading-relaxed font-bold break-words">{question.question}</span>
            </span>
            <HiChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
          </summary>
          <p className="mt-2 mb-1 text-sm leading-relaxed break-words text-muted-foreground">
            {question.suggested_approach}
          </p>
        </details>
      ))}
    </div>
  )
}
