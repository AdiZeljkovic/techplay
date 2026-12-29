import "../gta.css";
import { Ld } from "@/components/Ld";
import { BUY, getReview, ROAD, TRAILERS } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { crumbs, gtaMeta } from "../meta";
import { Head, More } from "../Parts";

export const revalidate = 3600;
export const generateMetadata = () => gtaMeta("/gta6/everything-we-know", "everything-we-know", {
  title: "GTA 6: Everything We Know About Release, Platforms, Price, Map and Cast",
  description: "GTA 6 facts, each marked confirmed or reported: the November 19, 2026 release, platforms, price, storage, the PC version, Vice City and Leonida, Jason and Lucia, trailers and awards.",
  keywords: ["GTA 6 everything we know", "GTA 6 confirmed details", "GTA 6", "Grand Theft Auto VI", "GTA 6 PC", "GTA 6 price", "Vice City", "Leonida", "Jason Duval", "Lucia Caminos"],
}, "article");

const day = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));

/* Each line knows how sure it is, and says so when it is anything less than confirmed */
const FACTS: [string, string, "Confirmed" | "Reported" | "Not announced"][] = [
  ["Released", "November 19, 2026.", "Confirmed"],
  ["Platforms", "PlayStation 5 and Xbox Series X|S.", "Confirmed"],
  ["Price", `${BUY.editions[0].name} ${BUY.editions[0].price}, ${BUY.editions[1].name} ${BUY.editions[1].price} on the US PlayStation Store.`, "Confirmed"],
  ["Storage", "Up to 212 GB of free space.", "Confirmed"],
  ["Setting", "The state of Leonida, a modern-day reimagining of Florida, centred on Vice City.", "Confirmed"],
  ["Protagonists", "Jason Duval and Lucia Caminos, the series' first playable female lead, in a Bonnie and Clyde style story.", "Confirmed"],
  ["Awards", "Game of the Year, Best Game Direction and Best Performance for Manni L. Perez at The Game Awards 2026.", "Confirmed"],
  ["PC version", "No PC version has been announced. GamesBeat reports the first quarter of 2027, citing four sources.", "Reported"],
  ["Map size", "Rockstar has not released official measurements.", "Not announced"],
];
/* the launch trailer has its own day in ROAD */
const road = [...TRAILERS.slice(1).reverse().map((t) => [t.date, t.title, t.title === "Trailer 1" ? "The reveal" : "The second look"]), ...ROAD.map((x) => [day(x.date), x.label, x.note])];
const FAQ: [string, string][] = [
  ["When did GTA 6 come out?", "Grand Theft Auto VI came out on November 19, 2026 on PlayStation 5 and Xbox Series X|S."],
  ["Is GTA 6 on PC?", "Not yet. Rockstar has only released it on PlayStation 5 and Xbox Series X|S. GamesBeat reports a PC version for the first quarter of 2027, but nothing is official."],
  ["Where is GTA 6 set?", "In the fictional state of Leonida, based on Florida. The main city is Vice City, a reimagining of Miami, alongside surrounding keys, swamps and rural areas."],
  ["Who are the GTA 6 protagonists?", "The game has two playable protagonists, Jason Duval and Lucia Caminos. Lucia is the first female lead in the series' history, and the two share a criminal partnership at the heart of the story."],
  ["How big is the GTA 6 map?", "Rockstar has not released official measurements. Our interactive map holds more than 11,000 places players have found, from collectibles to shops."],
  ["How much does GTA 6 cost?", `The ${BUY.editions[0].name} is ${BUY.editions[0].price} and the ${BUY.editions[1].name} is ${BUY.editions[1].price} on the US PlayStation Store.`],
  ["How much storage does GTA 6 need?", "Up to 212 GB of free space, depending on the device."],
];

export default async function Know() {
  const r = await getReview();
  const faq: [string, string][] = r ? [...FAQ.slice(0, 4), ["Is GTA 6 good?", `TechPlay scored it ${r.score.toFixed(1)}, ${r.word.toLowerCase()}. ${r.conclusion}`], ...FAQ.slice(4)] : FAQ, half = Math.ceil(faq.length / 2);
  return (
    <Shell><Ld of={[{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }, crumbs(["Facts and FAQ", "/gta6/everything-we-know"])]} />
      <main id="main" className="vc vc--sub">
        <Head art="/gta6/card-everything.webp" pos="50% 62%" title="GTA 6 facts and FAQ">Confirmed by Rockstar, or marked for what it is.</Head>
        <section className="gtf wrap">
          <div><h2>The facts</h2><dl>{FACTS.map(([k, v, s]) => <div key={k}><dt>{k}</dt><dd>{s !== "Confirmed" && <em className={`is-${s[0].toLowerCase()}`}>{s}</em>}{v}</dd></div>)}</dl></div>
          <div><h2>The road to launch</h2><ol>{road.map(([when, what, note]) => <li key={when}><small>{when}</small><b>{what}</b><span>{note}</span></li>)}</ol></div>
        </section>
        <section className="gts wrap">
          <h2>Questions people ask</h2>
          {/* two columns that open on their own, so an answer never leaves a hole beside it */}
          <div className="gtq">{[faq.slice(0, half), faq.slice(half)].map((col, i) => <div key={i}>{col.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>)}</div>
        </section>
        <More at="/gta6/everything-we-know" />
      </main>
    </Shell>
  );
}
