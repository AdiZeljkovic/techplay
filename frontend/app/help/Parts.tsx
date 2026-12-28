import type { ReactNode } from "react";
import { Glyph } from "@/components/Glyph";
import { Go, Pill, Touch } from "../_company/Kit";
import { HELP, LIVE, ORIGIN } from "@/lib/api";
import type { Card, Topic } from "./data";

export const CONTACT = `${LIVE ? ORIGIN : ""}/contact?from=help`, DISCORD = "https://discord.gg/wPQG9gUMXH";
export const href = (c: { topic: string; slug: string }) => `${HELP}/${c.topic}/${c.slug}`;
/* one mark per topic, by its live slug; a topic added later gets the lifebuoy */
const MARKS: Record<string, string> = { "account-and-sign-in": "user", "connected-accounts": "plug", "your-profile": "badge", "xp-and-levels": "bolt", "forum-and-community": "chat", discord: "users", "games-and-the-catalogue": "pad", "tools-and-lists": "list", giveaways: "gift", "shop-and-supporting-us": "bag", "email-and-notifications": "mail", "privacy-and-your-data": "lock" };
export const mark = (slug: string) => MARKS[slug] ?? "life";

/* The search box, as the live one is: a plain form to the results page. It works before any script has loaded, which matters,
   because the loudest question here ("the Create account button does nothing") is often a browser blocking scripts. */
export function SearchBox({ q = "", big = false }: { q?: string; big?: boolean }) {
  return (
    <form className="cpg__find" action={`${HELP}/search`} method="get" role="search">
      <label htmlFor="help-q" className="sr">Search the help centre</label>
      <input id="help-q" type="search" name="q" defaultValue={q} placeholder={big ? "What has gone wrong?" : "Search help"} autoComplete="off" maxLength={100} />
      <button type="submit" className="pill">Search<span className="disc" aria-hidden="true" /></button>
    </form>
  );
}

/* The letters that matched, marked, worked out on the server */
export function Lit({ text, q }: { text: string; q: string }): ReactNode {
  if (q.length < 2) return text;
  const at = text.toLowerCase().indexOf(q.toLowerCase());
  return at < 0 ? text : <>{text.slice(0, at)}<mark>{text.slice(at, at + q.length)}</mark><Lit text={text.slice(at + q.length)} q={q} /></>;
}

/* answers as cards: the topic where the list mixes topics, the question, and the line under it */
export function Answers({ items, q = "", topics }: { items: Card[]; q?: string; topics?: Topic[] }) {
  return (
    <ul className="cpg__ans">
      {items.map((a) => (
        <li key={a.slug}>
          <a href={href(a)}>
            {topics && <span className="cpg__k">{topics.find((t) => t.slug === a.topic)?.name}</span>}
            <b><Lit text={a.title} q={q} /></b>
            {a.excerpt && <span><Lit text={a.excerpt} q={q} /></span>}
            <Go />
          </a>
        </li>
      ))}
    </ul>
  );
}

/* The way out, at the end of every help page: both reach a person. The answer's slug rides along, as on the live site. */
export function StillStuck({ slug, title = "Still stuck?", text = "Both of these reach a person. Tell us what you tried — it saves a round trip." }: { slug?: string; title?: string; text?: string }) {
  return (
    <Touch eye="Talk to us" head={title} text={text}>
      <Pill to={["Email us", slug ? `${CONTACT}&article=${encodeURIComponent(slug)}` : CONTACT]} />
      <a className="btn" href={DISCORD} target="_blank" rel="noopener noreferrer"><Glyph n="discord" />Ask on Discord</a>
    </Touch>
  );
}
