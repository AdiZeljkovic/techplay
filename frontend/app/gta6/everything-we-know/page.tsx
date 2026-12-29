import "../gta.css";
import { Ld } from "@/components/Ld";
import { SITE } from "@/lib/api";
import { BUY, getReview, ROAD, TRAILERS } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { DoneHost, Tabs } from "../Done";
import { crumbs, gtaMeta } from "../meta";

export const revalidate = 3600;
export const generateMetadata = () => gtaMeta("/gta6/everything-we-know", "everything-we-know", {
  title: "GTA 6: Everything We Know About Release, Platforms, Price, Map and Cast",
  description: "GTA 6 facts, each marked confirmed or reported: the November 19, 2026 release, platforms, price, storage, the PC version, Vice City and Leonida, Jason and Lucia, trailers and awards.",
  keywords: ["GTA 6 everything we know", "GTA 6 confirmed details", "GTA 6", "Grand Theft Auto VI", "GTA 6 PC", "GTA 6 price", "Vice City", "Leonida", "Jason Duval", "Lucia Caminos"],
}, "article");

const day = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));

/* Each line says how sure it is, because the hub's promise is confirmed, not rumoured */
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
  const faq: [string, string][] = r ? [...FAQ.slice(0, 4), ["Is GTA 6 good?", `TechPlay scored it ${r.score.toFixed(1)}, ${r.word.toLowerCase()}. ${r.conclusion}`], ...FAQ.slice(4)] : FAQ;
  return (
    <Shell><Ld of={[{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }, crumbs(["Facts and FAQ", "/gta6/everything-we-know"])]} /><DoneHost>
      <main id="main" className="vc">
        <Tabs at="/gta6/everything-we-know" />
        <section className="vck">
          <img src="/gta6/card-everything.webp" alt="" />
          <div className="wrap"><h1>GTA 6: Facts and FAQ</h1><p>Out since 19 November 2026. Every detail here is confirmed by Rockstar or marked for what it is.</p></div>
        </section>
        <section className="vck2 wrap">
          <dl>{FACTS.map(([k, v, s]) => <div key={k}><dt>{k}</dt><dd>{v}</dd><dd className={`vck__s is-${s[0].toLowerCase()}`}>{s}</dd></div>)}</dl>
          <div><h2>How it launched</h2><ol>{ROAD.map((r) => <li key={r.date}><b>{day(r.date)}</b><span>{r.label}</span><small>{r.note}</small></li>)}</ol></div>
        </section>
        <section className="vck3 wrap">
          <article><h2>The setting: Vice City and Leonida</h2><p>GTA 6 returns to Vice City, Rockstar's take on Miami, for the first time since 2002. This time the city sits within the wider state of Leonida, a sun-soaked, neon-lit reimagining of Florida packed with beaches, swamps, keys and sprawling suburbs.</p><a className="vc__ln" href={`${SITE}/gta6/map`}>Explore the map</a></article>
          <article><h2>The protagonists: Jason and Lucia</h2><p>Jason Duval and Lucia Caminos are bound together in a relationship and a life of crime, in what Rockstar frames as a modern Bonnie and Clyde story.</p><a className="vc__ln" href={`${SITE}/gta6/characters`}>Meet the cast</a></article>
          <article><h2>The trailers</h2><p>{TRAILERS.length} official trailers came before launch, from the December 2023 reveal to the launch trailer in October 2026.</p><a className="vc__ln" href={`${SITE}/gta6#trailers`}>Watch them</a></article>
        </section>
        <section className="vck4 wrap">
          <h2>Frequently asked questions</h2>
          {faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>
      </main>
    </DoneHost></Shell>
  );
}
