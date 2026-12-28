"use client";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/ui";
import type { Game } from "@/lib/game";

/* The frame of a game's page. It shows the game's wide picture; a press opens the gallery, on the trailer when there is one.
   With `thumbs` the gallery's first pictures stand beside the frame and the frame shows the one that is chosen.
   The gallery itself (the lightbox) is <Media> in Game.tsx; this only asks it to open, by the "tp:media" event. */
const show = (i: number) => dispatchEvent(new CustomEvent("tp:media", { detail: i }));

export function Reel({ art, pos, items, name, thumbs = 0, children }: { art?: string; pos?: string; items: Game["media"]; name: string; thumbs?: number; children?: ReactNode }) {
  const [at, setAt] = useState(-1);
  const pic = at >= 0 ? items[at].src : art;
  const play = items[0]?.video ? 0 : -1;
  const shown = items.slice(0, thumbs), rest = items.length - thumbs;
  const inner = pic
    ? <img key={pic} src={pic} alt="" style={at < 0 && pos ? { objectPosition: pos } : undefined} fetchPriority="high" referrerPolicy="no-referrer" />
    : children;
  return (
    <>
      <figure className="syh__stage gmf__stage">
        {items.length > 0 ? (
          <button className="gmf__open" type="button" aria-label={play >= 0 && at < 0 ? `Watch the ${name} trailer` : `Open the ${name} pictures`} onClick={() => show(at >= 0 ? at : Math.max(0, play))}>
            {inner}
            {play >= 0 && at < 0 && <span className="gmf__play" aria-hidden="true"><i><Icon n="play" /></i></span>}
          </button>
        ) : inner}
      </figure>
      {shown.length > 0 && (
        <div className="gmfb__th" role="group" aria-label={`${name}: pictures and trailers`}>
          {shown.map((m, i) => {
            const last = i === thumbs - 1 && rest > 0;
            return (
              <button key={m.src} type="button" aria-pressed={last || m.video ? undefined : at === i} aria-label={last ? `All ${name} pictures` : m.video ? `Play the ${name} trailer` : `${name}, picture ${i + 1}`} onClick={() => (m.video || last ? show(i) : setAt(i))}>
                <img src={m.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" />
                {m.video && !last && <span className="gmfb__v" aria-hidden="true"><Icon n="play" /></span>}
                {last && <span className="gmfb__n">All pictures</span>}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
