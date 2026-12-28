import "../../../_shared/wheel.css";
import "../../../_shared/base.css";
import "../../lists.css";
import { notFound } from "next/navigation";
import { api, SITE } from "@/lib/api";
import { ago, clean } from "@/lib/format";
import { Thread } from "@/components/Thread";
import seed from "@/lib/seed.json";
import { Shell } from "../../../studios/Shell";
import pool from "../../../backlog-advisor/pool.json";

export const metadata = { title: "Game list: TechPlay" };

const ART = Object.fromEntries((pool as { slug: string; art?: string | null }[]).filter((p) => p.art).map((p) => [p.slug, p.art as string]));
const TIER: Record<string, [string, string]> = { S: ["#DC143C", "#fff"], A: ["#F26B2B", "#16100C"], B: ["#F2BC2E", "#16120A"], C: ["#4CC38A", "#0C1510"], D: ["#5B8DEF", "#0C1018"], F: ["#716E82", "#fff"] };
const KIND: Record<string, string> = { ranked: "Ranked list", tier: "Tier list", custom: "List", top10: "Top 10", top25: "Top 25", top100: "Top 100" };

type Item = { id: number; position: number; tier: string | null; note: string | null; game: { slug: string; name: string; released?: string; cover_url?: string } };

/* A list someone published, read from the portal and laid out like the board that makes one */
export default async function ListPage({ params }: { params: Promise<{ user: string; slug: string }> }) {
  const { user, slug } = await params;
  const r = await api(`/users/${encodeURIComponent(user)}/lists/${encodeURIComponent(slug)}`, 600), l = r?.data;
  if (!l) notFound();
  const u = String(l.user?.username ?? user), by = u.startsWith("deleted_user_") ? "a removed account" : clean(l.user?.display_name || u);
  /* Comments are the list's own (GameListController): flat, oldest first, and the author can turn them off */
  const cm = l.id ? await api(`/game-lists/${l.id}/comments`, 120) : null;
  const notes = ((cm?.data ?? []) as any[]).map((x) => ({ id: x.id as number, who: clean(x.user?.display_name || x.user?.username || "Member"), username: x.user?.username as string | undefined, avatar: x.user?.avatar_url as string | undefined, when: ago(x.created_at), text: clean(x.body ?? "") }));
  const items = ((l.items ?? []) as Item[]).filter((x) => x.game?.slug).sort((a, b) => a.position - b.position);
  const tiers = items.some((x) => x.tier) ? Object.keys(TIER).map((t) => [t, items.filter((x) => x.tier === t)] as const).filter(([, xs]) => xs.length) : null;
  const first = items[0]?.game, art = first ? ART[first.slug] : undefined;
  const row = (x: Item, n?: number) => (
    <li key={x.id}>
      <a href={`${SITE}/games/${x.game.slug}`}>
        {n !== undefined && <b className="lvw__n">{n}</b>}
        {x.game.cover_url && <img src={x.game.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" />}
        <span><strong>{clean(x.game.name)}</strong><small>{String(x.game.released ?? "").slice(0, 4)}</small>{x.note && <em>{clean(x.note)}</em>}</span>
      </a>
    </li>
  );
  return (
    <Shell>
      <main id="main" className="lst lvw">
        <div className="lst__bg" aria-hidden="true">{art ? <img src={art} alt="" className="is-art" /> : first?.cover_url ? <img src={first.cover_url} alt="" referrerPolicy="no-referrer" /> : null}</div>
        <div className="wrap lvw__in">
          <div className="lvw__h">
            <a className="lob__g" href="/lists#made">Game Lists</a>
            <p className="frb__eb">{KIND[String(l.list_type)] ?? "List"}, by {by}</p>
            <h1>{clean(l.name)}</h1>
            {l.description && <p className="whl__b">{clean(l.description)}</p>}
            <p className="frb__n">{items.length} {items.length === 1 ? "game" : "games"}{l.has_spoilers ? ". Has spoilers" : ""}</p>
            <a className="whl__go" href="/lists">Make your own</a>
          </div>
          {tiers ? (
            <div className="lvw__tiers">{tiers.map(([t, xs]) => (
              <section key={t} className="lvw__t" style={{ ["--c" as string]: TIER[t][0], ["--f" as string]: TIER[t][1] }}><b>{t}</b><ol className="lvw__l">{xs.map((x) => row(x))}</ol></section>
            ))}</div>
          ) : <ol className="lvw__l lvw__l--rank">{items.map((x, i) => row(x, i + 1))}</ol>}
          <div className="lvw__cm"><Thread id="lvw-cm" title="What people say" from="list" flat items={notes} me={{ name: "You", avatar: seed.avatar }} off={l.allow_comments === false ? `${by} turned comments off for this list.` : undefined} empty={`No comments yet. Say what this list got right, or what is missing.`} /></div>
        </div>
      </main>
    </Shell>
  );
}
