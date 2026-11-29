import type { InterviewQuestion, ResumeAnalysis } from "./types"

export const demoReview = {
  candidate: "Jordan Lee",
  role: "Product Designer at Lumen Studio",
  resume: [
    "Product designer with four years of experience in onboarding and design systems.",
    "Product Designer, Northstar. Redesigned account setup and worked with engineering to ship the new flow. Maintained shared components used across three product areas.",
    "Skills include Figma, user interviews, prototyping, and design systems.",
    "BA in Communication Design.",
  ],
  jobDescription: "Design onboarding flows, build accessible interfaces, and partner with researchers and engineers. Experience with usability testing and design systems is essential.",
  analysis: {
    overall_score: 74,
    sections: {
      formatting: {
        score: 84,
        issues: ["The experience entry lacks dates."],
        suggestions: ["Use the same date format for each role and keep dates next to the role title."],
      },
      summary: {
        score: 69,
        issues: ["The summary lists areas of experience without showing the scope of the work."],
        suggestions: ["Use the summary to spotlight the account setup redesign or the shared component library."],
      },
      experience: {
        score: 62,
        issues: ["The account setup example explains what shipped but leaves out the outcome."],
        suggestions: ["Add a verified outcome, such as a change in completion rate or time to finish."],
      },
      skills: {
        score: 72,
        issues: ["The skills list gives no examples of usability testing or accessibility work."],
        suggestions: ["If you did this work, name the methods you used and link each to a specific project."],
      },
      education: {
        score: 83,
        issues: [],
        suggestions: ["Add a relevant course or project if it demonstrates a skill the role asks for."],
      },
    },
    top_improvements: [
      "Show what changed after the account setup redesign with a result you can verify.",
      "Lead your summary with your strongest onboarding or design systems project.",
      "Give a specific example of usability testing or accessibility work if you have one.",
    ],
    job_match_score: 68,
    missing_keywords: ["Usability testing", "Accessibility"],
    tailored_suggestions: [
      "Put the account setup redesign first to show your onboarding experience.",
      "Explain which shared components you maintained and how you worked with engineering.",
      "If you tested the new flow, describe the method, what you learned, and what changed afterward.",
    ],
  } satisfies ResumeAnalysis,
  questions: [
    {
      question: "How did you decide what to change in account setup?",
      category: "Experience",
      suggested_approach: "Start with a point where users struggled. Describe an option you considered, what you chose, and how you checked the result.",
    },
    {
      question: "How did you make shared components useful across three product areas?",
      category: "Technical",
      suggested_approach: "Pick one component. Explain which needs were shared, where you allowed variation, and how you worked with engineers.",
    },
    {
      question: "How would you test whether a redesigned onboarding flow works?",
      category: "Problem-solving",
      suggested_approach: "Name the task you would give participants, what you would observe, and one outcome you would track after launch.",
    },
    {
      question: "What would you check for accessibility in the account setup flow?",
      category: "Technical",
      suggested_approach: "Discuss keyboard navigation, field labels, and how errors are announced. Give a real example if you have one.",
    },
    {
      question: "Tell me about a decision you made with engineering under a constraint.",
      category: "Behavioral",
      suggested_approach: "Describe the constraint, the trade-off you agreed on, and what you learned after shipping.",
    },
    {
      question: "What did a user interview reveal that changed your design?",
      category: "Experience",
      suggested_approach: "Describe how you recruited or selected participants, the unexpected finding, and the design decision it changed.",
    },
  ] satisfies InterviewQuestion[],
}
