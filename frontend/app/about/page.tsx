import { generatePageMetadata } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { api } from "@/lib/api";
import { getStaff } from "../legal/data";
import { AboutPage, type About } from "../_company/AboutPage";

export const generateMetadata = () => generatePageMetadata("/about", { title: "About Us", description: "TechPlay is an independent gaming and hardware publication from Sarajevo, built around a catalogue of over 330,000 games and a library that assembles itself from Steam, Xbox, PlayStation, GOG and Epic." });

const CHIEF = "Editor-in-Chief";

export default async function Page() {
  const { team, figures } = await getStaff();
  /* editors-in-chief first, then by how much each has published */
  const order = [...team.filter((p) => p.role === CHIEF), ...team.filter((p) => p.role !== CHIEF).sort((a, b) => b.pieces - a.pieces)];
  /* /staff names writers the author endpoint does not know (BACKEND-TODO 15), so each name links only where its page exists */
  const pages = await Promise.all(order.map((p) => api<any>(`/authors/${encodeURIComponent(p.slug)}`, 3600).then((r) => !!r?.author, () => false)));
  const d: About = { people: order.map((p, i) => ({ ...p, page: pages[i] })), f: figures };
  return (
    <Shell wide>
      <main id="main" className="co abt">
        <AboutPage d={d} />
      </main>
    </Shell>
  );
}
