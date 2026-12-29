"use client";
import { useEffect, useSyncExternalStore } from "react";
import { apply, choose, chosen, watch, type Theme } from "@/lib/theme";
import { Icon } from "./ui";

/* The one button that turns the site over. The sun shows in the dark and the moon in the light (theme.css picks), so the server
   draws the same thing for everybody. */
export function ThemeButton({ className = "iconbtn" }: { className?: string }) {
  useEffect(() => { apply(); return watch(() => {}); }, []);
  return (
    <button className={`${className} thm`} type="button" aria-label="Switch between light and dark" onClick={() => choose(document.documentElement.dataset.theme === "light" ? "dark" : "light")}>
      <Icon n="sun" /><Icon n="moon" />
    </button>
  );
}

const WAYS: [Theme, string, string][] = [["dark", "Dark", "How the site was drawn, and what everybody starts with."], ["light", "Light", "Dark words on a light page. Pictures keep their colours."], ["system", "Same as my device", "Follows the setting on this phone or computer."]];

export function ThemePick() {
  const at = useSyncExternalStore(watch, chosen, () => "dark" as Theme);
  return (
    <div className="st__pick" role="radiogroup" aria-label="Theme">
      {WAYS.map(([k, l, t]) => <label key={k} className={at === k ? "is-on" : undefined}><input type="radio" name="theme" checked={at === k} onChange={() => choose(k)} /><span><b>{l}</b><small>{t}</small></span></label>)}
    </div>
  );
}