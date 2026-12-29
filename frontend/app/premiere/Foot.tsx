import "./foot.css";
import type { ReactNode } from "react";
import { api, HELP } from "@/lib/api";
import { getMenus, SITE } from "@/lib/premiere";
import { ToTop } from "./ToTop";

/* The site footer ("Kartice", chosen 2026-12-29 in place of "Kolone"): the site's own rule, one red card leads and the rest are
   dark. The red one is the brand and the ways out. Every dark card is filled to its foot by its own kind of row: Games says what
   stands behind each door, the tools show their picture, Read and TechPlay are plain. The small print stands under the cards.
   `wide` follows a page whose sections run 1680 wide on large screens. */
const DISCORD = "https://discord.gg/wPQG9gUMXH";
const LEGAL = [["Privacy", "/privacy"], ["Terms", "/terms"], ["Cookies", "/cookies"], ["Impressum", "/impressum"]];
const READ: [string, string][] = [["News", "/news"], ["The Feed", "/latest"], ["Reviews", "/reviews"], ["Guides", "/guides"], ["Hardware", "/hardware"]];
/* Help Centre answers questions, Support Us takes donations */
const ABOUT: [string, string][] = [["About Us", "/about"], ["Help Centre", HELP], ["Contact", "/contact"], ["Advertise With Us", "/marketing"], ["Our Rating System", "/rating-system"], ["Shop", "/shop"], ["Support Us", "/support"], ["RSS", "/rss"]];
const url = (h: string) => (h.startsWith("http") ? h : SITE + h);
const n = (v: number) => v.toLocaleString("en-US");

/* The networks, in production's order. Each is drawn only when its address is filled in the admin (GET /settings),
   so a network TechPlay is not on leaves no dead icon. */
export const NETS: [string, string, ReactNode][] = [
  ["facebook_url", "Facebook", <path key="f" d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />],
  ["instagram_url", "Instagram", <g key="i"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.3" cy="6.7" r="1.2" /></g>],
  ["youtube_url", "YouTube", <path key="y" fillRule="evenodd" d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17ZM10 15l5-3-5-3z" />],
  ["tiktok_url", "TikTok", <path key="t" d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.75a4.85 4.85 0 0 1-1.01-.06z" />],
  ["bluesky_url", "Bluesky", <path key="b" d="M5.769 3.383C8.322 5.298 11.07 9.18 12 11.264c.93-2.084 3.678-5.966 6.231-7.881C20.067 2.005 23 .935 23 4.28c0 .668-.383 5.611-.607 6.414-.783 2.79-3.628 3.502-6.158 3.071 4.421.752 5.546 3.245 3.116 5.738-4.615 4.734-6.634-1.187-7.151-2.705-.095-.278-.139-.408-.14-.297-.001-.111-.045.019-.14.297-.517 1.518-2.536 7.439-7.151 2.705-2.43-2.493-1.305-4.986 3.116-5.738-2.53.431-5.375-.281-6.158-3.071C1.383 9.891 1 4.948 1 4.28c0-3.345 2.933-2.275 4.769-.897z" />],
  ["twitter_url", "X", <path key="x" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644z" />],
];

/* The red card: who this is, Discord first because that is where the community is, and the networks to follow */
async function Brand() {
  const r = await api<any>("/settings", 3600), s = r?.data ?? r ?? {}, nets = NETS.filter(([k]) => s[k]);
  return (
    <div className="ftx__b">
      <a className="ftx__logo" href="/" aria-label="TechPlay home"><img src="/brand/logo.png" alt="" width={800} height={135} loading="lazy" /></a>
      <p>Gaming news, scored reviews, release dates, and one library for everything you play.</p>
      <div className="ftx__go">
        <a className="pill" href={s.discord_url || DISCORD} target="_blank" rel="noopener noreferrer">Join our Discord<span className="disc" aria-hidden="true" /></a>
        {nets.length > 0 && <div className="ftx__nets">{nets.map(([k, l, d]) => (
          <a className="ftx__so" key={k} href={s[k]} target="_blank" rel="noopener noreferrer" aria-label={l} title={l}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{d}</svg></a>
        ))}</div>}
      </div>
    </div>
  );
}

const Card = ({ title, kind, children }: { title: string; kind: string; children: ReactNode }) => <div className={`ftx__c ftx__c--${kind}`}><h3>{title}</h3><ul>{children}</ul></div>;
const Row = ({ to, name, sub, pic }: { to: string; name: string; sub?: string; pic?: string }) => (
  <li><a href={url(to)}>{pic && <img src={pic} alt="" width={64} height={36} loading="lazy" />}<span><b>{name}</b>{sub && <small>{sub}</small>}</span></a></li>
);

export async function Foot({ wide }: { wide?: boolean }) {
  const { count, studios, releases, tools } = await getMenus(), next = releases[0];
  return (
    <footer className={wide ? "ftx ftx--wide" : "ftx"}>
      <div className="wrap">
        <div className="ftx__box"><div className="ftx__in">
          <Brand />
          <nav className="ftx__nav" aria-label="Everything on TechPlay">
            <Card title="Games" kind="games">
              <Row to="/games" name="Game Database" sub={count ? `${n(count)} games on record` : undefined} />
              <Row to="/calendar" name="Release Calendar" sub={next ? `Next: ${next.name}, ${next.when}` : undefined} />
              <Row to="/studios" name="Studios" sub={studios.total ? `${n(studios.total)} studios on record` : undefined} />
            </Card>
            <Card title="Read" kind="read">{READ.map(([l, h]) => <Row key={h} to={h} name={l} />)}</Card>
            <Card title="Hubs & Tools" kind="tools">{tools.map((x) => <Row key={x.key} to={x.href} name={x.name} pic={`/_next/image?url=%2Ftools%2F${x.key}.webp&w=128&q=75`} />)}</Card>
            <Card title="TechPlay" kind="about">{ABOUT.map(([l, h]) => <Row key={h} to={h} name={l} />)}</Card>
          </nav>
        </div></div>
        <div className="ftx__fine">
          <div className="ftx__legal"><span>&copy; {new Date().getFullYear()} TechPlay</span>{LEGAL.map(([l, h]) => <a key={h} href={SITE + h}>{l}</a>)}</div>
          <div className="ftx__by"><span>Made by<a href="https://luminor.agency" target="_blank" rel="noopener noreferrer">Luminor Solutions</a></span><ToTop /></div>
        </div>
      </div>
    </footer>
  );
}