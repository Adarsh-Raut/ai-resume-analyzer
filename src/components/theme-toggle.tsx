"use client"

import { HiSun, HiMoon } from "react-icons/hi2"

export function ThemeToggle() {
  function toggle() {
    const dark = document.documentElement.classList.toggle("dark")
    try {
      localStorage.setItem("theme", dark ? "dark" : "light")
    } catch {
      // The theme can still change for this page when storage is unavailable.
    }
  }

  return (
    <button
      onClick={toggle}
      className="flex min-h-11 items-center justify-center gap-1.5 rounded-sm px-2 text-xs font-bold text-primary hover:bg-muted"
      aria-label="Toggle dark mode"
    >
      <HiSun aria-hidden className="hidden size-4 dark:block" />
      <span className="hidden sm:dark:inline">Light mode</span>
      <HiMoon aria-hidden className="size-4 dark:hidden" />
      <span className="hidden sm:inline dark:hidden">Dark mode</span>
    </button>
  )
}
