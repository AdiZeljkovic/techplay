import { Glyph } from "@/components/Glyph";
import { SITE } from "@/lib/api";
import type { getPremiere } from "@/lib/premiere";
import { rankImg, rankTitle } from "@/lib/ranks";
import { Quests } from "./Mine";

/* The front page's Community ("Konzole", chosen 2026-12-22). Every player is a handheld in a flat colour taken from the picture of
   the game they have played the most, and that picture is on its screen. Printed on the shell: the hours; on the name tag: the
   player and the rank in words (the rank owl is drawn only on the visitor's own card). The last one, for a visitor, waits for a coin. Under them, one row: Discord at the left, the way in (a guest joins, a member opens their quests) at the right. */
const nf = (n: number) => n.toLocaleString("en-GB");
const YOU = "hsl(350 62% 29%)";
/* Two shells of one colour never stand side by side: among the four everyone sees, the later of such a pair trades places with the
   next one. The order of the list is not a ranking, so nothing is claimed by it. */
const hue = (c: string) => Number(/hsl\((\d+)/.exec(c ?? "")?.[1] ?? 0);
type Player = Awaited<ReturnType<typeof getPremiere>>["players"][number];
const near = (a: Player, b: Player) => { const d = Math.abs(hue(a.field) - hue(b.field)); return Math.min(d, 360 - d) < 14; };
function spread(list: Player[]) {
  const out = list.slice(0, 4);
  for (let i = 1; i < out.length - 1; i++) if (near(out[i - 1], out[i]) && !near(out[i - 1], out[i + 1])) [out[i], out[i + 1]] = [out[i + 1], out[i]];
  return [...out, ...list.slice(4)];
}
const Pad = () => <span className="hh__k" aria-hidden="true"><i className="hh__d" /><i className="hh__m" /><i className="hh__ab" /></span>;

export function Community({ players, discord }: { players: Player[]; discord: { members: number; online: number } | null }) {
  return (
    <>
      <ol className={players.length ? "hh" : "hh for-guest"} aria-label="Players, each with the game they have played the most">
        {spread(players).map((p, i) => (
          <li key={p.username} className={i === 4 ? "for-member" : undefined} style={{ ["--c" as string]: p.field }}>
            <a href={`${SITE}/profile/${p.username}`}>
              <span className="hh__s"><img src={p.src} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ objectPosition: p.pos }} /></span>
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
          <a className="is-discord" href="https://discord.gg/wPQG9gUMXH"><Glyph n="discord" /><b>Discord</b>{discord?.online != null && <small>{nf(discord.members)} members, {nf(discord.online)} online</small>}</a>
        </nav>
        <a className="pill for-guest" href={`${SITE}/register`}>Join TechPlay<span className="disc" aria-hidden="true" /></a>
        <Quests />
      </div>
    </>
  );
}
