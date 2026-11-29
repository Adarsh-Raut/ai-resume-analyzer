export function scoreLabel(score: number) {
  if (score >= 90) return "Excellent"
  if (score >= 80) return "Great"
  if (score >= 70) return "Good"
  if (score >= 60) return "Fair"
  return "Needs Work"
}

export function sectionLabel(key: string) {
  const labels: Record<string, string> = {
    formatting: "Formatting",
    summary: "Summary",
    experience: "Experience",
    skills: "Skills",
    education: "Education",
  }
  return labels[key] ?? key
}
