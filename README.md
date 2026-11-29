# 📄 AI Resume Analyzer

> Upload your resume (PDF) and get instant AI-powered feedback to land more interviews.

**[Live Demo](https://ai-resume-analyzer0.vercel.app/)** · **Built with Next.js 16, Tailwind CSS, shadcn/ui, and the Vercel AI SDK**

---

## Overview

![AI Resume Analyzer upload screen](docs/screenshots/home.webp)

AI Resume Analyzer parses your PDF resume, runs it through an LLM, and returns structured feedback across five sections — formatting, summary, experience, skills, and education. You also get an overall score, top improvement priorities, job description matching, and a generated set of interview questions.

| Resume scorecard | Interview questions |
| --- | --- |
| ![Overall score and section breakdown](docs/screenshots/analysis.webp) | ![Generated interview questions](docs/screenshots/questions.webp) |

The same results in dark mode:

![Analysis in dark mode](docs/screenshots/analysis-dark.webp)

*Screenshots use a fictional sample resume.*

---

## Try the demo

Select **Try the demo** on the upload screen to open Jordan Lee’s fictional resume review. Explore the scorecard, job match, and sample interview questions. The demo uses bundled sample results and keeps them separate from your own history.

## Features

- 📤 **Drag-and-Drop Upload** — PDF files via react-dropzone
- 🎯 **Scorecard** — overall score, five section bars, and the next changes to make
- 📋 **Section Analysis** — expandable cards with issues and suggestions per section
- 💼 **Job Description Matching** — paste a JD to get a match score, missing keywords, and tailored suggestions
- ❓ **Interview Question Generator** — AI-generated questions with category badges and talking points
- 🧠 **Multi-Model AI** — switch between Groq, OpenAI GPT, Google Gemini, or Anthropic Claude with your own API key
- 📜 **Analysis History** — last 10 analyses saved to localStorage, click to revisit
- 🌙 **Dark Mode** — system-aware with no-flash inline script

---

## Tech Stack

| Layer      | Technology                                                                              |
| ---------- | --------------------------------------------------------------------------------------- |
| Framework  | Next.js 16 (App Router, Turbopack)                                                      |
| Language   | TypeScript (strict mode)                                                                |
| AI SDK     | Vercel AI SDK (`@ai-sdk/groq`, `@ai-sdk/openai`, `@ai-sdk/google`, `@ai-sdk/anthropic`) |
| PDF        | PDF.js (`pdfjs-dist`)                                                                 |
| Styling    | Tailwind CSS + shadcn/ui + Framer Motion                                                |
| Icons      | react-icons (Heroicons v2)                                                              |
| Validation | Zod                                                                                     |

---

## Getting Started

### Prerequisites

- Node.js 24.x
- A [Groq API key](https://console.groq.com) for the default model, or your own provider key via model settings

Analysis history is stored in the browser. Local setup requires no database, Docker, or sign-in.

### 1. Clone and install

```bash
git clone https://github.com/Adarsh-Raut/ai-resume-analyzer.git
cd ai-resume-analyzer
npm ci
```

### 2. Environment variables

If you already have a `.env.local`, keep it. Otherwise, copy the example and fill in `GROQ_API_KEY`:

```bash
cp .env.example .env.local
```

### 3. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If another project is using port 3000, run `npm run dev -- -p 3100` and open [http://localhost:3100](http://localhost:3100).

To use a different provider key, open model settings (the gear icon in the top bar). To verify the setup, upload a text-based sample PDF, run **Analyze Resume**, then open **Interview** to generate questions. You can also choose **Paste resume text**. The upload limit is 4 MB and 25 pages.

---

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── analyze/            # POST — returns analysis JSON
│   │   ├── extract/            # POST — reads text from a PDF
│   │   └── generate-questions/ # POST — returns interview questions
│   ├── globals.css
│   ├── layout.tsx              # Root layout with theme/no-flash script
│   └── page.tsx                # Main page: hero, upload, results
├── components/
│   ├── ui/                     # shadcn/ui primitives
│   ├── analysis-card.tsx       # Score gauge + section accordions + JD match
│   ├── file-upload.tsx         # Drag-and-drop zone + JD textarea toggle
│   ├── history-panel.tsx       # Saved analysis history
│   ├── interview-questions-card.tsx  # Question list with categories
│   ├── model-selector.tsx      # Provider/API-key settings popover
│   └── theme-toggle.tsx        # Dark/light mode toggle
├── lib/
│   ├── ai.ts                   # Provider-agnostic AI functions (analyzeResume, generateInterviewQuestions)
│   ├── score-utils.ts          # Score color/label/icon helpers
│   ├── types.ts                # Shared TypeScript interfaces
│   ├── use-analysis-history.ts # localStorage history hook
│   └── utils.ts                # cn() utility
```

---

## API

### `POST /api/extract`

Accepts a multipart form with a `file` field and returns `{ text }`.

### `POST /api/analyze`

Accepts JSON with a `resumeText` string or a multipart form with a `file` field. Both formats accept `jobDescription`, `provider`, `apiKey`, and `model`.

Returns:

```json
{
  "analysis": {
    "overall_score": 78,
    "sections": { "formatting": { "score": 65, "issues": [...], "suggestions": [...] }, ... },
    "top_improvements": ["..."],
    "job_match_score": 82,
    "missing_keywords": ["React", "TypeScript"],
    "tailored_suggestions": ["..."]
  },
  "text": "extracted PDF text"
}
```

### `POST /api/generate-questions`

Accepts JSON: `{ resumeText, jobDescription?, provider?, apiKey?, model? }`

Returns:

```json
{
  "questions": [
    { "question": "...", "category": "Behavioral", "suggested_approach": "..." }
  ]
}
```

Each endpoint returns `{ error, code, requestId }` on failure.

---

## Architecture Notes

### PDF Text Extraction

Uses the PDF.js legacy build to extract text page by page. Next.js loads the package externally on the server. Visitors can paste their resume text if the PDF is a scan or cannot be opened. The page keeps extracted text in memory so a failed analysis can be retried without uploading again.

### Model-Agnostic AI Layer

The `lib/ai.ts` module abstracts all provider differences behind a `getModel(config)` factory. Each provider SDK is lazy-created with the user's API key. Fallback to Groq + `GROQ_API_KEY` env var when no custom config is set.

### History Persistence

Analysis results are stored in `localStorage` (key `resume-history`, capped at 10 entries). The `use-analysis-history` hook handles loading, saving, and FIFO eviction. Resume text is kept in the current page session for interview questions. After a refresh, re-upload or paste the resume to generate new questions.

### No-Flash Dark Mode

An inline `<script>` in `layout.tsx` reads `localStorage` before React hydrates, applying the `.dark` class to `<html>` immediately. This prevents the white flash on page load.

---

## Scripts

```bash
npm run dev       # Start development server (Turbopack)
npm run build     # Production build
npm run start     # Start production server
npm run lint      # Run ESLint
```

Run the regression tests against a local production build. Test PDFs contain fictional content, and the AI provider is mocked.

```bash
npx playwright install chromium
npm run build
npm test
```

---

## Screenshots

Start the dev server with `npm run dev -- -p 3100`. In a second terminal, run the capture and optimization scripts.

```bash
npx playwright install chromium
node docs/screenshots/capture.mjs
node docs/screenshots/optimize.mjs
```

The capture script uses the built-in demo by default, so it runs without an API key. Desktop and mobile PNGs go to the gitignored `docs/screenshots/raw/` directory. The optimizer writes the four README WebPs at up to 1,600 pixels wide.

Use `BASE_URL` for a different dev-server URL, or set `SAMPLE_PDF` to capture the live analysis flow with a fictional PDF and a configured API key.

---

## License

MIT

---

Built by [Adarsh Raut](https://adarshraut.vercel.app), software engineer and full stack developer in Pune · [LinkedIn](https://www.linkedin.com/in/adarsh-raut/) · [GitHub](https://github.com/Adarsh-Raut)

Read how it was built: [How I built an AI Resume Analyzer](https://adarshraut.vercel.app/blog/how-i-built-ai-resume-analyzer)
