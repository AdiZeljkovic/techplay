"use client";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Track } from "@/components/Session";
import type { PSlide } from "@/lib/premiere";

/* The front page's hero ("Okvir", chosen 2026-12-22). The story's picture stands whole and sharp in a frame, the five stories
   the editors flag wait as a list beside it, and the headline sits under the picture on a field of the story's own colour.
   The stories, their order and every word are the portal's own. The section pages keep Hero.tsx. */
export function HeroFrame({ slides }: { slides: PSlide[] }) {
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const n = slides.length, s = slides[i];
  if (!s) return null;
  const go = (k: number) => { const t = (k + n) % n; setI(t); tabs.current[t]?.focus(); };
  const keys = (k: number) => (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); go(k + 1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); go(k - 1); }
  };
  /* The stories turn by themselves and wait while the pointer or the focus is on the hero */
  const hold = { onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false), onFocusCapture: () => setFocus(true), onBlurCapture: () => setFocus(false) };
  const running = !hover && !focus;

  return (
    <div className="hxa" style={{ ["--amb" as string]: s.field ?? s.color } as CSSProperties}>
      <div className="wrap hxa__in">
        <div className="hxa__stage" {...hold}>
          {slides.map((x, k) => <a key={x.id} className={k === i ? "on" : undefined} href={x.href} tabIndex={-1} aria-hidden="true"><img src={x.art} alt="" style={{ objectPosition: x.pos }} {...(k === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} /></a>)}
        </div>
        <div className="hxa__list" role="tablist" aria-orientation="vertical" aria-label="Featured stories" {...hold}>
          {slides.map((x, k) => (
            <button key={x.id} id={`tab-${x.id}`} ref={(el) => { tabs.current[k] = el; }} role="tab" type="button" className="hxa__row" aria-selected={k === i} aria-controls="hero-panel" tabIndex={k === i ? 0 : -1} onClick={() => setI(k)} onKeyDown={keys(k)}>
              <img src={x.art} alt="" loading="lazy" style={{ objectPosition: x.pos }} />
              <span><small>{x.type}{x.score != null && <i className={`sc sc--xs ${x.tone}`}>{x.score.toFixed(1)}</i>}</small><b>{x.short}</b></span>
              {/* The timer is a CSS animation, so reduced motion stops the stories turning by themselves */}
              {k === i && <span className="hxa__bar" aria-hidden="true"><i key={x.id} style={{ animationPlayState: running ? "running" : "paused" }} onAnimationEnd={() => setI((k + 1) % n)} /></span>}
            </button>
          ))}
        </div>
        <div className="hxa__copy" id="hero-panel" role="tabpanel" aria-labelledby={`tab-${s.id}`} key={s.id} {...hold}>
          <h2 className={s.title.length > 52 ? "long" : s.title.length <= 24 ? "short" : undefined}><a href={s.href}>{s.title}</a></h2>
          <p className="hero__by">{s.avatar && <img src={s.avatar} alt="" width={24} height={24} />}{s.by && <b>{s.by}</b>}<span>{s.type}</span>{s.when && <span>{s.when}</span>}{s.read && <span>{s.read}</span>}</p>
          <div className="hero__act">
            <a className="pill" href={s.href}>{s.cta}<span className="disc" aria-hidden="true" /></a>
            {s.slug && <Track slug={s.slug} name={s.game ?? s.title} />}
            {s.score != null && <span className={`sc sc--lg ${s.tone}`}><b>{s.score.toFixed(1)}</b><small>{s.word}</small></span>}
          </div>
        </div>
      </div>
    </div>
  );
}
