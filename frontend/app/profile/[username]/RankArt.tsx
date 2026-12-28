"use client";
import { useEffect, useState } from "react";
import { rankImg, rankTitle } from "@/lib/ranks";
import { Owl3D } from "./Owl3D";

/* The rank, alive. On the first visit of a session the owl spins in and lands (the rank-up moment), then keeps its idle loop,
   a slow sway and a breath. Reduced motion gets the still render. With inspect, the picture opens the owl in real 3D.
   Art: scripts/blender/buffy/owl_run.py */
const REVEAL_MS = 2300;
export function RankArt({ name, size = 200, reveal = false, inspect = false }: { name: string; size?: number; reveal?: boolean; inspect?: boolean }) {
  const [src, setSrc] = useState<string | null>(null), [open, setOpen] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setSrc(rankImg(name)); return; }
    const idle = rankImg(name, "idle"), key = `tp-rank-seen-${name}`;
    let seen = true;
    try { seen = sessionStorage.getItem(key) === "1"; sessionStorage.setItem(key, "1"); } catch { /* storage blocked: just loop */ }
    if (!reveal || seen) { setSrc(idle); return; }
    new Image().src = idle;
    setSrc(`${rankImg(name, "reveal")}?t=${Date.now()}`);
    const t = setTimeout(() => setSrc(idle), REVEAL_MS);
    return () => clearTimeout(t);
  }, [name, reveal]);
  const pic = <img src={src ?? rankImg(name)} alt="" width={size} height={size} style={reveal && !src ? { opacity: 0 } : undefined} />;
  if (!inspect) return pic;
  return <><button type="button" className="o3__open" aria-label={`See ${rankTitle(name)} in 3D`} onClick={() => setOpen(true)}>{pic}<em aria-hidden="true">3D</em></button>{open && <Owl3D name={name} onClose={() => setOpen(false)} />}</>;
}
