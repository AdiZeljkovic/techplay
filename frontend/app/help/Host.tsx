"use client";
import { useEffect } from "react";
import { HELP, ORIGIN } from "@/lib/api";

/* On help.techplay.gg every path is a help page (next.config.ts maps the host onto /help), so the header's and the footer's
   relative links would open "/games" inside the help centre. There they are pointed back at the main site: once when the page
   opens, and at the click for what is drawn later (menus, search). Links between answers carry the help host already. */
export function Host() {
  useEffect(() => {
    if (!HELP.startsWith("http") || location.host !== new URL(HELP).host) return;
    const out = (a: Element) => { const h = a.getAttribute("href") ?? ""; if (/^\/(?!\/)/.test(h)) a.setAttribute("href", ORIGIN + h); };
    document.querySelectorAll("a[href^='/']").forEach(out);
    const at = (e: Event) => { const a = (e.target as Element).closest?.("a[href^='/']"); if (a) out(a); };
    /* window, so it runs before the document's own listeners add a way back that means nothing on the other host */
    addEventListener("click", at, true); addEventListener("auxclick", at, true);
    return () => { removeEventListener("click", at, true); removeEventListener("auxclick", at, true); };
  }, []);
  return null;
}
