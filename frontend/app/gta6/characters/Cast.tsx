import { shot } from "@/lib/shot";
import type { Person } from "@/lib/gta6";
import { Back } from "../Parts";

export const Faces = ({ people }: { people: Person[] }) => (
  <ul className="gtc__g">{people.map((c) => <li key={c.slug}><a href={`/gta6/characters/${c.slug}`}><img src={shot(c.image, 640)} alt="" loading="lazy" /><b>{c.name}</b></a></li>)}</ul>
);

/* Two leads carry the story, so they carry the page. Everyone else stands behind them. */
export function Cast({ cast }: { cast: Person[] }) {
  const leads = cast.filter((c) => c.role === "protagonist"), rest = cast.filter((c) => c.role !== "protagonist");
  return (
    <>
      <section className="gtc wrap">
        <Back /><h1>GTA 6 characters</h1>
        <div className="gtc__l">{leads.map((c) => <a key={c.slug} href={`/gta6/characters/${c.slug}`}><img src={shot(c.image, 1080)} alt="" fetchPriority="high" /><span><b>{c.name}</b><small>Protagonist</small></span></a>)}</div>
      </section>
      {rest.length > 0 && <section className="gts wrap"><h2>The cast</h2><Faces people={rest} /></section>}
    </>
  );
}
