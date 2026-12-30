import "../../../premiere/premiere.css";
import "../../../premiere/head.css";
import "../../../premiere/home.css";
import "../../../_section/listing.css";
import "../../maker.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMenus, PNAV } from "@/lib/premiere";
import { ORIGIN } from "@/lib/api";
import { Foot } from "../../../premiere/Foot";
import { menusX } from "../../../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { Ld } from "@/components/Ld";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getMade, ldLists } from "../../data";
import { Made } from "../../Made";
import { DisplayAd } from "@/components/ads/AdSense";

type P = { params: Promise<{ tag: string }> };
const raw = (t: string) => { try { return decodeURIComponent(t); } catch { return t; } };
const pretty = (t: string) => raw(t).replace(/-/g, " ");
const about = (t: string) => `Rankings and tier lists tagged ${t}, made by the TechPlay community.`;

/* An address is written with dashes, so "co-op" and "open world" both arrive with one: the tag as written is asked first */
async function tagged(t: string) { const a = await getMade(raw(t)); return a.length || raw(t) === pretty(t) ? a : getMade(pretty(t)); }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { tag } = await params, t = pretty(tag),
    title = `${t} game lists`, url = `${ORIGIN}/lists/tag/${tag}`;
  return { title, description: about(t), alternates: { canonical: url }, openGraph: { title, description: about(t), url } };
}

/* One tag: only the published lists wearing it. A tag nobody uses has no page. */
export default async function Tag({ params }: P) {
  const { tag } = await params, t = pretty(tag), [d, made] = await Promise.all([getMenus(), tagged(tag)]);
  if (!made.length) notFound();
  return (
    <Session>
      <div className="P feed">
        <Ld of={ldLists(`${t} game lists`, `/lists/tag/${tag}`, about(t), made)} />
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main">
          <div className="mk mk--tag">
            <div className="fbar fbar--top"><div className="wrap fbar__in"><h1>Game Lists</h1><a className="btn mk__back" href="/lists">Make a list</a></div></div>
            <Made lists={made} title={`Tagged ${t}`} />
            <aside className="wrap ad adb adb--end" aria-label="Advertisement"><DisplayAd /></aside>
          </div>
        </main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
