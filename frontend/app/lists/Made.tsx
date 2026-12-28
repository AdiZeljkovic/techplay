import type { CSSProperties } from "react";

export type CardData = { name: string; kind: string; by?: string; covers: string[]; cover?: string | null; field: string; tags?: string[]; href?: string };

/* Spaces read as dashes in the address; a tag that has a dash of its own goes as it is */
export const tagPath = (t: string) => `/lists/tag/${encodeURIComponent(t.includes("-") ? t : t.toLowerCase().replace(/\s+/g, "-"))}`;

/* One list, as a card: the picture its author gave it, or its first four covers, framed on the colour of the first one.
   A published list is a link. One of your own is a button that opens it in the editor. */
export function ListCard({ l, on, onOpen }: { l: CardData; on?: boolean; onOpen?: () => void }) {
  const pic = <span className={`lc__pic${l.cover ? " is-own" : ""}`} aria-hidden="true">{l.cover ? <img src={l.cover} alt="" loading="lazy" /> : [0, 1, 2, 3].map((i) => l.covers[i] ? <img key={i} src={l.covers[i]} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i key={i} />)}</span>;
  const words = <span className="lc__w"><strong>{l.name}</strong><small>{l.by ? `${l.kind}, by ${l.by}` : l.kind}</small></span>;
  return (
    <article className={`lc${on ? " is-on" : ""}`} style={{ "--c": l.field } as CSSProperties}>
      {onOpen ? <button type="button" className="lc__a" aria-pressed={!!on} onClick={onOpen}>{pic}{words}</button> : <a className="lc__a" href={l.href}>{pic}{words}</a>}
      {!!l.tags?.length && <ul className="lc__tags">{l.tags.map((t) => <li key={t}><a href={tagPath(t)}>{t}</a></li>)}</ul>}
    </article>
  );
}

export function Made({ lists, title = "Lists by players" }: { lists: CardData[]; title?: string }) {
  return (
    <section className="mk__sec" id="made" aria-labelledby="made-h">
      <div className="wrap">
        <div className="mk__sh"><h2 id="made-h">{title}</h2></div>
        {lists.length ? <div className="lcs">{lists.map((l) => <ListCard key={l.href} l={l} />)}</div> : <p className="mk__empty">Nobody has published a list yet.</p>}
      </div>
    </section>
  );
}
