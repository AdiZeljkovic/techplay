
/* The front page's Guides ("Fascikle", chosen 2026-12-22). Every game is a folder in a flat colour taken from its own picture: the
   game's name and the number of guides on the tab, two sheets showing over the pocket, and on the pocket the picture and the guides.
   The game with the most to read takes two thirds of the row. */
const LEVEL: Record<string, number> = { beginner: 1, intermediate: 2, advanced: 3 };
const Lv = ({ d }: { d?: string }) => { const lv = LEVEL[d ?? ""] ?? 0; return lv > 0 ? <span className="lv"><span aria-hidden="true">{[1, 2, 3].map((k) => <i key={k} className={k <= lv ? "on" : undefined} />)}</span>{d}</span> : null; };

export function Guides({ sets }: { sets: any[] }) {
  const lead = (sets[0]?.guides.length ?? 0) > 1, list = sets.slice(0, lead ? 2 : 3);
  return (
    <div className="fd">
      {list.map((s: any, i: number) => (
        <section className={lead && i === 0 ? "fd__c is-wide" : "fd__c"} key={s.game} style={{ ["--c" as string]: s.field }} aria-label={`${s.game} guides`}>
          <h3 className="fd__t"><b>{s.game}</b><small>{s.guides.length === 1 ? "1 guide" : `${s.guides.length} guides`}</small></h3>
          <div className="fd__b">
            <div className="fd__f">
              <span className="fd__p"><img src={s.art} alt="" loading="lazy" /></span>
              <ul>{s.guides.slice(0, 3).map((g: any) => <li key={g.url}><a href={g.url}><b>{g.title}</b><Lv d={g.difficulty} /></a></li>)}</ul>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
