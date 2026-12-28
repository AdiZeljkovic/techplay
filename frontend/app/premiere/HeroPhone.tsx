"use client";
import { useRef, useState, type CSSProperties } from "react";
import type { PSlide } from "@/lib/premiere";

/* The front page's first screen on a phone: three candidates (2026-12-28), one shown at a time by html[data-mh], which the
   address sets with ?mh=a|b|c. Above 760px none of them shows and HeroFrame does the work.
     a "Plakat": one story fills the screen as a tall framed slice with its words under it; a swipe turns to the next.
     b "Spil":   the stories are closed colour cards in a row, the next one showing at the edge.
     c "Naslovna": the first story stands whole, the other four wait under it as a short index. No swiping.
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

function Deck({ slides }: { slides: PSlide[] }) {
  const d = useDeck(slides.length), s = slides[d.i] ?? slides[0];
  return (
    <div className="mh mh--b" style={{ ["--amb" as string]: s.field ?? s.color } as CSSProperties}>
      <ol className="mhb" ref={d.ref} onScroll={d.onScroll} {...d.hold}>
        {slides.map((x, k) => (
          <li className="mhb__c" key={x.id} style={{ ["--c" as string]: x.field ?? x.color } as CSSProperties}>
            <a href={x.href}>
              <span className="mhb__p">
                <img src={x.art} alt="" style={{ objectPosition: x.pos }} {...(k === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />
                {x.score != null && <i className={`sc ${x.tone}`}><b>{x.score.toFixed(1)}</b></i>}
              </span>
              <span className="mhb__x">
                <small className="mhb__k"><strong>{x.type}</strong>{x.when && <span>{x.when}</span>}</small>
                <b className={size(x.title)}>{x.title}</b>
                <span className="mhb__f">
                  <span className="mhb__by">{x.avatar && <img src={x.avatar} alt="" width={28} height={28} loading="lazy" />}<span>{x.by}{x.read && <small>{x.read}</small>}</span></span>
                  <span className="disc" aria-hidden="true" />
                </span>
              </span>
            </a>
          </li>
        ))}
      </ol>
      <Segs slides={slides} i={d.i} auto={d.auto} go={d.go} next={d.next} stop={d.stop} />
    </div>
  );
}

function Cover({ slides }: { slides: PSlide[] }) {
  const s = slides[0], rest = slides.slice(1, 5);
  return (
    <div className="mh mh--c" style={{ ["--amb" as string]: s.field ?? s.color } as CSSProperties}>
      <a className="mhc__pic" href={s.href} tabIndex={-1} aria-hidden="true"><img src={s.art} alt="" style={{ objectPosition: s.pos }} fetchPriority="high" /></a>
      <div className="mhc__x">
        <Facts x={s} />
        <h2 className={size(s.title)}><a href={s.href}>{s.title}</a></h2>
        <div className="mhc__act">
          <a className="pill mh__go" href={s.href}>{s.cta}<span className="disc" aria-hidden="true" /></a>
          {s.score != null && <span className={`sc sc--lg ${s.tone}`}><b>{s.score.toFixed(1)}</b><small>{s.word}</small></span>}
        </div>
      </div>
      <ol className="mhc__list" aria-label="More stories">
        {rest.map((x) => (
          <li key={x.id} style={{ ["--c" as string]: x.field ?? x.color } as CSSProperties}>
            <a href={x.href}>
              <img src={x.art} alt="" loading="lazy" style={{ objectPosition: x.pos }} />
              <span><small>{x.type}{x.score != null && <i className={`sc sc--xs ${x.tone}`}>{x.score.toFixed(1)}</i>}</small><b>{x.short}</b></span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function HeroPhone({ slides }: { slides: PSlide[] }) {
  if (!slides.length) return null;
  return (
    <>
      <Poster slides={slides} />
      <Deck slides={slides} />
      <Cover slides={slides} />
    </>
  );
}
