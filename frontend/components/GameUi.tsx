"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const SOUND = "techplay.sound";

/* Short menu ticks, made on the spot so there is nothing to download. Off until the player turns them on. */
export function useTick() {
  const [on, setOn] = useState(false);
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => { setOn(localStorage.getItem(SOUND) === "1"); }, []);
  const play = useCallback((f: number, loud = .05) => {
    if (!on) return;
    const a = (ctx.current ??= new AudioContext()), o = a.createOscillator(), v = a.createGain(), t = a.currentTime;
    o.type = "triangle"; o.frequency.setValueAtTime(f, t); v.gain.setValueAtTime(loud, t); v.gain.exponentialRampToValueAtTime(.0001, t + .09);
    o.connect(v).connect(a.destination); o.start(t); o.stop(t + .1);
  }, [on]);
  const flip = () => setOn((x) => { try { localStorage.setItem(SOUND, x ? "0" : "1"); } catch { /* private mode */ } return !x; });
  return { on, flip, play };
}

/* A controller drives the page the way it drives a console menu */
export function usePad(act: { left: () => void; right: () => void; up?: () => void; down?: () => void; a: () => void; x: () => void; y: () => void; b?: () => void; lb?: () => void; rb?: () => void }) {
  const [pad, setPad] = useState(false);
  const live = useRef(act);
  useEffect(() => { live.current = act; });
  useEffect(() => {
    let raf = 0, wait = 0, held = false; const was: Record<number, boolean> = {};
    const loop = (t: number) => {
      const g = [...(navigator.getGamepads?.() ?? [])].find(Boolean) ?? null;
      setPad(!!g);
      if (g) {
        const dialog = document.querySelector<HTMLDialogElement>("dialog[open]"), hit = (n: number) => { const p = !!g.buttons[n]?.pressed, r = p && !was[n]; was[n] = p; return r; };
        const l = !!g.buttons[14]?.pressed || (g.axes[0] ?? 0) < -.5, r = !!g.buttons[15]?.pressed || (g.axes[0] ?? 0) > .5, u = !!g.buttons[12]?.pressed || (g.axes[1] ?? 0) < -.5, d = !!g.buttons[13]?.pressed || (g.axes[1] ?? 0) > .5;
        const back = hit(1);
        if (back) dialog?.close();
        if (!dialog) {
          if (back) live.current.b?.();
          if (hit(4)) live.current.lb?.(); if (hit(5)) live.current.rb?.();
          if ((l || r || u || d) && t >= wait) { (l ? live.current.left : r ? live.current.right : u ? live.current.up : live.current.down)?.(); wait = t + (held ? 130 : 280); held = true; }
          if (!l && !r && !u && !d) { held = false; wait = 0; }
          if (hit(0)) live.current.a(); if (hit(2)) live.current.x(); if (hit(3)) live.current.y();
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return pad;
}

export const Key = ({ k, pad, g }: { k: string; pad: boolean; g: string }) => pad ? <kbd className={`kb kb--${g.toLowerCase()}`}>{g}</kbd> : <kbd className="kb">{k}</kbd>;
