"use client";
import { useEffect, useRef } from "react";
import { useSession } from "@/components/Session";
import { useTick } from "@/components/GameUi";
import { say } from "@/lib/client";
import { statusOf, usePut, type Seed } from "./Shelf";

const VERB: Record<string, string> = { w: "wishlist", p: "playing", c: "completed" };

/* The game page's one-key verbs: W, P and C put this game on the member's shelf, and the same key takes it off again */
export function Keys({ g }: { g: Seed }) {
  const { user } = useSession(), { play } = useTick(), { cur, put, busy } = usePut(g);
  const now = useRef({ user, cur, busy, put, play });
  useEffect(() => { now.current = { user, cur, busy, put, play }; });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable], dialog, [popover]")) return;
      const s = VERB[e.key.toLowerCase()], n = now.current;
      if (!s || n.busy) return;
      e.preventDefault();
      if (n.user !== "member") { say("Sign in and W, P and C put this game on your shelf."); return; }
      if (s === "completed" && g.soon) { say(`${g.name} is not out yet.`); return; }
      const next = n.cur?.[0] === s ? null : s, moved = !!n.cur && !!next;
      n.play(next ? 660 : 330);
      /* the session says when a game goes on or off the shelf; a move from one status to another is said here */
      void n.put(next).then((ok) => { if (ok && moved) say(`${g.name}: ${statusOf(next!)?.[1]}.`); });
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [g.slug, g.name, g.soon]);
  return null;
}