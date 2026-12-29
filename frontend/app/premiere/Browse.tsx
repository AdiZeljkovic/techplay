import { shot } from "@/lib/shot";
import { Roll } from "./Roll";

/* Browse ("Diskovi", chosen 2026-12-22): the eight genres as game discs laid over one another, each with a rim in the colour of
   its own picture; the one under the pointer comes to the top. The random game stands under them. */
type Genre = { name: string; url: string; src: string; pos: string; count: number | null; field: string };
const nf = (n: number) => n.toLocaleString("en-GB");

export function Browse({ genres }: { genres: Genre[] }) {
  return (
    <div className="dsk">
      <ol className="dsk__row" aria-label="Browse by genre">
        {genres.map((g, k) => <li key={g.name} style={{ ["--c" as string]: g.field, zIndex: genres.length - k }}><a href={g.url}><span className="dsk__d"><img src={shot(g.src, 640)} alt="" loading="lazy" style={{ objectPosition: g.pos }} /></span><b>{g.name}</b>{g.count != null && <small>{nf(g.count)} games</small>}</a></li>)}
      </ol>
      <div className="dsk__b">
        <Roll />
      </div>
    </div>
  );
}
