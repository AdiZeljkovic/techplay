import "../../../premiere/premiere.css";
import "../../../premiere/head.css";
import "../../../premiere/home.css";
import "../../../latest/feed.css";
import "../../maker.css";
import { notFound } from "next/navigation";
import { getPremiere, PNAV } from "@/lib/premiere";
import { Foot } from "../../../premiere/Foot";
import { menusX } from "../../../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getMade } from "../../data";
import { Made } from "../../Made";

const pretty = (t: string) => decodeURIComponent(t).replace(/-/g, " ");
export async function generateMetadata({ params }: { params: Promise<{ tag: string }> }) { return { title: `${pretty((await params).tag)} game lists: TechPlay` }; }

/* One tag: only the published lists wearing it. A tag nobody uses has no page, as on the live site. */
export default async function Tag({ params }: { params: Promise<{ tag: string }> }) {
  const tag = pretty((await params).tag), [d, made] = await Promise.all([getPremiere(), getMade(tag)]);
  if (!made.length) notFound();
  return (
    <Session>
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main">
          <div className="mk mk--tag">
            <div className="fbar fbar--top"><div className="wrap fbar__in"><h1>Game Lists</h1><a className="btn mk__back" href="/lists">Make a list</a></div></div>
            <Made lists={made} title={`Tagged ${tag}`} />
          </div>
        </main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
