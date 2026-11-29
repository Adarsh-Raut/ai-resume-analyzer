import type { Metadata } from "next"
import { DM_Sans, Manrope, IBM_Plex_Mono } from "next/font/google"
import "./globals.css"

const dmSans = DM_Sans({
  variable: "--font-resume-body",
  subsets: ["latin"],
})

const manrope = Manrope({
  variable: "--font-resume-heading",
  subsets: ["latin"],
})

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-resume-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
})

export const metadata: Metadata = {
  title: "ResumeAI — Smart Resume Analyzer",
  description: "Upload your resume and get AI-powered feedback to improve it",
  authors: [{ name: "Adarsh Raut", url: "https://adarshraut.vercel.app" }],
  creator: "Adarsh Raut",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${manrope.variable} ${ibmPlexMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var theme;
                try { theme = localStorage.getItem('theme'); } catch {}
                if (!theme) {
                  theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                }
                if (theme === 'dark') {
                  document.documentElement.classList.add('dark');
                }
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  )
}
