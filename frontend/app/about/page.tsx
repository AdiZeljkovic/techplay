import { generatePageMetadata } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { Ld } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { getSite } from "@/lib/site";
import { getWriters } from "../_company/people";
import { AboutPage } from "../_company/AboutPage";

export const generateMetadata = async () => generatePageMetadata("/about", { title: "About TechPlay", description: `TechPlay is an independent games and hardware site from ${(await getSite()).city}. Meet the writers, see how we work and who pays for it.` });

export default async function Page() {
  const [{ people, figures }, site] = await Promise.all([getWriters(), getSite()]);
  return (
    <Shell wide>
      <Ld of={{ "@context": "https://schema.org", "@type": "AboutPage", name: "About TechPlay", url: `${ORIGIN}/about`, about: { "@id": `${ORIGIN}/#organization` } }} />
      <main id="main" className="co abt">
        <AboutPage d={{ people, f: figures, site }} />
      </main>
    </Shell>
  );
}
