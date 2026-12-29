"use client";
/* Light or dark. The choice lives in this browser under "theme": dark (or nothing) is the site as it was drawn, light is the
   second set of values in app/theme.css, and system follows the device. PREPAINT in app/layout.tsx sets data-theme before the
   first paint; this file changes it afterwards and keeps every open tab in step. */
export type Theme = "dark" | "light" | "system";
const KEY = "theme", ASK = "(prefers-color-scheme: light)", CHANGED = "tp:theme";

export function chosen(): Theme { try { const t = localStorage.getItem(KEY); return t === "light" || t === "system" ? t : "dark"; } catch { return "dark"; } }

export function apply(t: Theme = chosen()) {
  const light = t === "light" || (t === "system" && matchMedia(ASK).matches), d = document.documentElement;
  if (light) d.dataset.theme = "light"; else delete d.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#F1EFF5" : "#05070A");
}

export function choose(t: Theme) {
  try { if (t === "dark") localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch { /* storage blocked: it holds until the page is left */ }
  apply(t); dispatchEvent(new CustomEvent(CHANGED, { detail: t }));
}

export function watch(f: () => void) {
  const m = matchMedia(ASK), own = () => f(), other = (e: StorageEvent) => { if (e.key === KEY || e.key === null) { apply(); f(); } }, device = () => apply();
  addEventListener(CHANGED, own); addEventListener("storage", other); m.addEventListener("change", device);
  return () => { removeEventListener(CHANGED, own); removeEventListener("storage", other); m.removeEventListener("change", device); };
}