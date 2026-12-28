"use client";
import { useRef, useState, type CSSProperties } from "react";
import type { PSlide } from "@/lib/premiere";

/* The front page's first screen on a phone ("Plakat", chosen 2026-12-28): one story fills the screen as a tall framed slice with its
   words under it, and a swipe turns to the next. Above 760px it does not show and HeroFrame does the work.
   The stories, their order and every word are the portal's own, the same five the wide hero shows. */

const quiet = () => document.documentElement.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;

function useDeck(n: number) {
  const ref = useRef<HTMLOListElement>(null);
  const [i, setI] = useState(0);
  /* the stories turn by themselves once, and stop for good as soon as a finger lands on them */
  const [auto, setAuto] = useState(true);
  const onScroll = () => {
    const el = ref.current; if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0, far = Infinity;
    for (let k = 0; k < el.children.length; k++) {
      const c = el.children[k] as HTMLElement, d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      if (d < far) { far = d; best = k; }
    }
    setI(best);
  };
  const go = (k: number) => {
    const el = ref.current, c = el?.children[k] as HTMLElement | undefined; if (!el || !c) return;
    const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
    el.scrollTo({ left: c.offsetLeft - pad, behavior: quiet() ? "auto" : "smooth" });
  };
  const next = () => { if (i < n - 1) go(i + 1); else setAuto(false); };
  const hold = { onPointerDown: () => setAuto(false), onWheel: () => setAuto(false) };
  return { ref, i, go, onScroll, auto, next, hold, stop: () => setAuto(false) };
}

function Segs({ slides, i, auto, go, next, stop }: { slides: PSlide[]; i: number; auto: boolean; go: (k: number) => void; next: () => void; stop: () => void }) {
  return (
    <div className="mh__seg" role="tablist" aria-label="Featured stories">
      {slides.map((x, k) => (
        <button key={x.id} type="button" role="tab" aria-selected={k === i} aria-label={x.short} className={k < i ? "is-done" : undefined} onClick={() => { stop(); go(k); }}>
          {k === i && <i key={`${x.id}${auto}`} className={auto ? "is-run" : undefined} onAnimationEnd={next} />}
        </button>
      ))}
    </div>
  );
}

const size = (t: string) => (t.length > 52 ? "long" : t.length <= 24 ? "short" : undefined);
const Facts = ({ x }: { x: PSlide }) => <p className="mh__k"><b>{x.type}</b>{x.by && <span>{x.by}</span>}{x.when && <span>{x.when}</span>}{x.read && <span>{x.read}</span>}</p>;

function Poster({ slides }: { slides: PSlide[] }) {
  const d = useDeck(slides.length), s = slides[d.i] ?? slides[0];
  return (
    <div className="mh mh--a" style={{ ["--amb" as string]: s.field ?? s.color } as CSSProperties}>
      <ol className="mha" ref={d.ref} onScroll={d.onScroll} {...d.hold}>
        {slides.map((x, k) => (
          <li className="mha__s" key={x.id}>
            <a className="mha__pic" href={x.href} tabIndex={-1} aria-hidden="true">
              <img src={x.art} alt="" style={{ objectPosition: x.tall ?? x.pos }} {...(k === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />
            </a>
            <div className={x.score != null ? "mha__x has-sc" : "mha__x"}>
              {x.score != null && <span className={`mha__sc sc ${x.tone}`}><b>{x.score.toFixed(1)}</b></span>}
              {x.score != null && x.word && <span className="mha__w">{x.word}<span className="sr"> out of 10</span></span>}
              <Facts x={x} />
              <h2 className={size(x.title)}><a href={x.href}>{x.title}</a></h2>
              <a className="pill mh__go" href={x.href}>{x.cta}<span className="disc" aria-hidden="true" /></a>
            </div>
          </li>
        ))}
      </ol>
      <Segs slides={slides} i={d.i} auto={d.auto} go={d.go} next={d.next} stop={d.stop} />
    </div>
  );
}

export function HeroPhone({ slides }: { slides: PSlide[] }) {
  return slides.length ? <Poster slides={slides} /> : null;
}
