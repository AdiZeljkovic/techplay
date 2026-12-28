"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSession } from "@/components/Session";
import { useTick } from "@/components/GameUi";
import { AlbumCtx, HAVE } from "./album";
import { putShelf, statusOf, useShelf, type Seed } from "./Shelf";

const VERB: Record<string, string> = { w: "wishlist", p: "playing", c: "completed" };

/* ---------------- the game layer: the album, one-key verbs, a toast ---------------- */
export function AlbumProvider({ base, onRoll, play, home, children }: { base: Record<string, string>; onRoll: (q?: Record<string, string>, label?: string) => void; play: (f: number, loud?: number) => void; home?: Seed; children: ReactNode }) {
  const { user } = useSession(), member = user === "member", shelf = useShelf();
  const status = useCallback((s: string) => (member ? shelf[s]?.status ?? base[s] : undefined), [member, shelf, base]);
  const has = useCallback((s: string) => HAVE.has(status(s) ?? ""), [status]);
  const hov = useRef<Seed | null>(null);
  const [toast, setToast] = useState<{ text: string; sub?: string; n: number } | null>(null);
  const say = useCallback((text: string, sub?: string) => setToast((t) => ({ text, sub, n: (t?.n ?? 0) + 1 })), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  /* W, P and C file the game under the pointer (or the focused one) without opening anything */
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable], dialog")) return;
      const s = VERB[e.key.toLowerCase()]; if (!s) return;
      const el = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-slug]");
      const g = hov.current ?? (el ? { slug: el.dataset.slug!, name: el.dataset.name!, cover: el.dataset.cover } : null) ?? home ?? null;
      if (!g) return;
      e.preventDefault();
      if (!member) { say("Sign in to start your album", "Then W, P and C file any game in one key"); return; }
      const next = status(g.slug) === s ? null : s;
      putShelf(g, next); play(next ? 660 : 330);
      say(next ? g.name : `${g.name} taken off`, next ? `Filed under ${statusOf(next)?.[1]}` : "Back to how it was");
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [member, status, say, play, home]);

  const value = useMemo(() => ({ member, status, has, hover: (g: Seed | null) => { hov.current = g; }, roll: onRoll, say, play }), [member, status, has, onRoll, say, play]);
  return (
    <AlbumCtx.Provider value={value}>
      {children}
      {toast && <div className="gtoast" key={toast.n} role="status"><b>{toast.text}</b>{toast.sub && <small>{toast.sub}</small>}</div>}
    </AlbumCtx.Provider>
  );
}

/* The game page's layer: the member's real shelf, the one-key verbs for this game, the shared sound setting */
export function GameLayer({ base, g, children }: { base: Record<string, string>; g: Seed; children: ReactNode }) {
  const { play } = useTick();
  return <AlbumProvider base={base} home={g} play={play} onRoll={() => { location.href = "/games?mode=roll"; }}>{children}</AlbumProvider>;
}

