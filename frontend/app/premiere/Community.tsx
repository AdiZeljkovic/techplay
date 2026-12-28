import { Glyph } from "@/components/Glyph";
import { SITE } from "@/lib/api";
import { rankImg, rankTitle } from "@/lib/ranks";

/* The front page's Community ("Konzole", chosen 2026-12-22). Every player is a handheld in a flat colour taken from the picture of
   the game they have played the most, and that picture is on its screen. Printed on the shell: the hours; on the name tag: the
   player and the rank in words (the rank owl is drawn only on the visitor's own card). The last one, for a visitor, waits for a coin. Under them, one row: Discord at the left, the way in (a guest joins, a member opens their quests) at the right. */
const nf = (n: number) => n.toLocaleString("en-GB");
const YOU = "hsl(350 62% 29%)";
/* Two shells of one colour never stand side by side: among the four everyone sees, the later of such a pair trades places with the
   next one. The order of the list is not a ranking, so nothing is claimed by it. */
const hue = (c: string) => Number(/hsl\((\d+)/.exec(c ?? "")?.[1] ?? 0);
const near = (a: any, b: any) => { const d = Math.abs(hue(a.field) - hue(b.field)); return Math.min(d, 360 - d) < 14; };
function spread(list: any[]) {
  const out = list.slice(0, 4);
  for (let i = 1; i < out.length - 1; i++) if (near(out[i - 1], out[i]) && !near(out[i - 1], out[i + 1])) [out[i], out[i + 1]] = [out[i + 1], out[i]];
  return [...out, ...list.slice(4)];
}
const Pad = () => <span className="hh__k" aria-hidden="true"><i className="hh__d" /><i className="hh__m" /><i className="hh__ab" /></span>;

export function Community({ d }: { d: any }) {
  return (
    <>
      <ol className="hh" aria-label="Players, each with the game they have played the most">
        {spread(d.players).map((p: any, i: number) => (
          <li key={p.username} className={i === 4 ? "for-member" : undefined} style={{ ["--c" as string]: p.field }}>
            <a href={`${SITE}/profile/${p.username}`}>
              <span className="hh__s"><img src={p.src} alt="" loading="lazy" style={{ objectPosition: p.pos2 }} /></span>
              <span className="hh__x"><strong>{nf(p.hours)}</strong><span>hours in <b>{p.game}</b></span></span>
              <span className="hh__w">{p.avatar && <img src={p.avatar} alt="" width={36} height={36} loading="lazy" />}<span><b>{p.name}</b><small>{p.rank}, Level {p.level}</small></span></span>
              <Pad />
            </a>
          </li>
        ))}
        {/* the empty place, as an arcade waits for player two */}
        <li className="is-you for-guest" style={{ ["--c" as string]: YOU }}>
          <a href={`${SITE}/register`}>
            <span className="hh__s"><span className="hh__off"><picture><source srcSet={rankImg("Newcomer")} media="(prefers-reduced-motion: reduce)" /><img src={rankImg("Newcomer", "idle")} alt={`${rankTitle("Newcomer")} rank`} width={168} height={168} loading="lazy" /></picture><em aria-hidden="true">Insert coin</em></span></span>
            <span className="hh__x"><strong>Your card</strong><span>Link Steam and your games and hours come across.</span></span>
            <span className="hh__w"><span><b>You</b><small>{rankTitle("Newcomer")}, Level 1</small></span><span className="disc" aria-hidden="true" /></span>
            <Pad />
          </a>
        </li>
      </ol>
      <div className="cmr">
        <nav className="cml" aria-label="Where the community meets">
          <a className="is-discord" href="https://discord.gg/wPQG9gUMXH"><Glyph n="discord" /><b>Discord</b>{d.discord?.online != null && <small>{d.discord.members} members, {d.discord.online} online</small>}</a>
        </nav>
        <a className="pill for-guest" href={`${SITE}/register`}>Join TechPlay<span className="disc" aria-hidden="true" /></a>
        <a className="pill for-member" href={`${SITE}/profile/${d.me?.username ?? "adi"}?tab=progression`}>Your quests<span className="disc" aria-hidden="true" /></a>
      </div>
    </>
  );
}
