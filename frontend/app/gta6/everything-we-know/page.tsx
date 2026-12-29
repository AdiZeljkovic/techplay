import "../gta.css";
import { Ld } from "@/components/Ld";
import { BUY, getMapCounts, getReview } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { crumbs, gtaMeta } from "../meta";
import { Head, More } from "../Parts";

export const revalidate = 3600;
export const generateMetadata = () => gtaMeta("/gta6/everything-we-know", "everything-we-know", {
  title: "GTA 6: Everything We Know After Launch - PC, Online, Length, Map Size and Updates",
  description: "GTA 6 facts checked since launch: story length and missions, endings, map size, frame rate on every console, sales, awards, every update, and what is known about GTA 6 on PC and GTA 6 Online.",
  keywords: ["GTA 6 everything we know", "GTA 6 PC", "GTA 6 Online", "GTA 6 length", "GTA 6 map size", "GTA 6 60fps", "GTA 6 update", "GTA 6 sales", "GTA 6 price", "Leonida"],
}, "article");

/* This page is written by hand. When a fact changes, change it here and move the date. */
const CHECKED = "29 December 2026";
const [std, ult] = BUY.editions;

const NUMBERS: [string, string][] = [
  ["$3.79 billion", "Retail sales on day one, by Take-Two's own estimate"],
  ["39 million", "Players on PS5 in the first four days, says Sony"],
  ["98", "On Metacritic for PS5, down from 99 at launch"],
  ["8 of 9", "Nominations won at The Game Awards 2026"],
];

/* Each line knows how sure it is, and says so when it is anything less than confirmed */
type Mark = "Reported" | "Not announced" | "Players' count";
type Fact = [string, string, Mark?];
const GAME: Fact[] = [
  ["Setting", "The state of Leonida, a modern-day reimagining of Florida, with Vice City as its biggest city."],
  ["Map size", "Roughly twice the size of GTA 5's map, according to Rockstar. It has not given a figure in square kilometres."],
  ["Leads", "Jason Duval and Lucia Caminos. You switch between them, and Lucia is the first woman to lead a story in the main series."],
  ["Story length", "About 50 to 60 hours for the story, longer if you stop for everything else.", "Players' count"],
  ["Missions", "Five chapters and 91 story missions, plus two optional jobs.", "Players' count"],
  ["Endings", "More than one. What you choose and how you play decide which you see."],
  ["After the story", "You can keep playing with both leads. The last mission stays open to replay, earlier ones do not."],
];
const RUNS: Fact[] = [
  ["Frame rate", "30 frames per second on every console, with no performance mode."],
  ["PS5 Pro", "The steadiest version in Digital Foundry's tests, with sharper upscaling and ray-traced shadows."],
  ["PS5, Series X", "Mostly 30, with drops into the low 20s in the heaviest scenes."],
  ["Series S", "The weakest version: 720p before upscaling, often in the mid to high 20s."],
];
const BUYING: Fact[] = [
  ["Platforms", "PlayStation 5 and Xbox Series X|S. Xbox One can only stream it through Xbox Cloud Gaming."],
  ["Price", `${std.name} ${std.price}, ${ult.name} ${ult.price} on the US PlayStation Store.`],
  ["Disc", "There is none. The boxed version holds a download code."],
  ["Storage", "Clear at least 212 GB before you install."],
  ["Languages", "English voices, with text in 12 languages."],
  ["Mode", "Single-player, and it can be played offline."],
  ["Rating", "Mature 17+ in North America, PEGI 18 in Europe."],
];
const NEXT: Fact[] = [
  ["PC version", "Rockstar has not announced one. GamesBeat reports the first quarter of 2027, citing four sources.", "Reported"],
  ["GTA 6 Online", "Rockstar has not announced an online mode. Bloomberg expects it in 2027, and Kotaku's sources say not before summer.", "Reported"],
  ["60 fps mode", "Nothing is planned publicly. Digital Foundry calls it extremely unlikely on consoles.", "Not announced"],
  ["Story add-ons", "Rockstar has not announced any.", "Not announced"],
  ["GTA Online", "The GTA 5 version carries on. Take-Two says it will keep supporting it."],
];

const BEFORE: [string, string, string][] = [
  ["December 2023", "Trailer 1", "The reveal, with 2025 as the target"],
  ["Early May 2025", "First delay", "Moved to 26 May 2026"],
  ["6 May 2025", "Trailer 2", "Jason, Lucia and the rest of the cast"],
  ["November 2025", "Second delay", "Moved to 19 November 2026"],
  ["27 August 2026", "An Extended Look", "About 27 minutes of the game running on PS5"],
  ["16 October 2026", "Launch trailer", "Rockstar's third trailer, 90 seconds"],
  ["10 November 2026", "Pre-load opens", "Nine days ahead of launch"],
];
const SINCE: [string, string, string][] = [
  ["19 November 2026", "Launch", "PlayStation 5 and Xbox Series X|S"],
  ["20 November 2026", "Take-Two's first numbers", "$3.79 billion on day one, 32.5 million units before release"],
  ["23 November 2026", "First update", "Fewer crashes, story calls and autosaves repaired"],
  ["30 November 2026", "Title Update 930.087.001", "More than 100 fixes, many for missions that could not be finished"],
  ["8 December 2026", "Second round of fixes", "Fully Catered, Power Play and The Cartel Heist, plus autosaves"],
  ["10 December 2026", "Game of the Year", "Eight wins at The Game Awards, Best Performance for Manni L. Perez among them"],
  ["11 December 2026", "The score", "The original music by Justice comes out as an album"],
];

const SOURCES: [string, string][] = [
  ["Take-Two", "https://www.take2games.com/ir/news/grand-theft-auto-vi-shatters-entertainment-box-office-records"],
  ["PlayStation Store", BUY.ps],
  ["Xbox", BUY.xbox],
  ["Rockstar's update notes", "https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s"],
  ["Metacritic", "https://www.metacritic.com/game/grand-theft-auto-vi/"],
  ["GamesBeat on PC", "https://gamesbeat.com/grand-theft-auto-vis-pc-release-is-slated-for-q1-2027/"],
  ["Digital Foundry's tests, via Wccftech", "https://wccftech.com/playstation-5-pro-grand-theft-auto-vi-60-fps-most-stable/amp/"],
  ["Shacknews on the map", "https://www.shacknews.com/article/151228/what-is-the-map-size-gta-6"],
];

const questions = (places: number): [string, string][] => [
  ["Is GTA 6 on PC?", "Not yet. Rockstar has only released it on PlayStation 5 and Xbox Series X|S. GamesBeat reports a PC version for the first quarter of 2027, but nothing is official. Anything offered as GTA 6 for PC today is not Rockstar's, and Take-Two has been having unofficial ports taken down."],
  ["Is there a GTA 6 Online?", "No. GTA 6 is a single-player game and Rockstar has not announced an online mode or a date. Bloomberg reports that one is expected in 2027, and Kotaku's sources say it is unlikely before summer. GTA Online for GTA 5 is still running."],
  ["How long is GTA 6?", "Most players need about 50 to 60 hours for the story. Side missions, collectibles and 100% take far longer."],
  ["How many missions does GTA 6 have?", "Players count 91 story missions over five chapters, plus two optional jobs. Rockstar has not published a number."],
  ["Does GTA 6 have more than one ending?", "Yes. Your choices, how violently you play, how close Jason and Lucia are and how much you have saved all matter. Guides do not agree on how many variations there are."],
  ["Can you keep playing after the story?", "Yes. After the credits you are back in Leonida with both leads and can finish everything that is left. The last mission stays on the map if you want to see another ending."],
  ["Can you replay missions in GTA 6?", "Only the last one. There is no mission replay menu, so keep a manual save before anything you want to see again."],
  ["Does GTA 6 run at 60 fps?", "No. It runs at 30 frames per second on every console, PS5 Pro included, and there is no performance mode. Digital Foundry found PS5 Pro the steadiest and Xbox Series S the weakest."],
  ["How big is the GTA 6 map?", `Rockstar says roughly twice the size of GTA 5's. It has not given an exact figure.${places ? ` Our interactive map holds ${places.toLocaleString("en-GB")} places, from collectibles to shops.` : ""}`],
  ["How many copies has GTA 6 sold?", "Take-Two has confirmed 32.5 million units before release and $3.79 billion in day-one retail sales. Higher totals you may read, such as 53 million in the first week, are estimates by analysts."],
  ["How much does GTA 6 cost?", `The ${std.name} is ${std.price} and the ${ult.name} is ${ult.price} on the US PlayStation Store. The ${ult.name} adds exclusive vehicles, weapons, clothes and activities.`],
  ["Does GTA 6 come on a disc?", "No. The boxed version contains a code for the digital download."],
  ["Can you play GTA 6 on Xbox One?", "Only by streaming it through Xbox Cloud Gaming. You need cloud access and your own copy of the game. There is no version that runs on the console itself."],
];

const Facts = ({ title, of }: { title: string; of: Fact[] }) => (
  <div><h2>{title}</h2><dl>{of.map(([k, v, s]) => <div key={k}><dt>{k}</dt><dd>{s && <em className={s === "Reported" ? "is-r" : undefined}>{s}</em>}{v}</dd></div>)}</dl></div>
);
const Road = ({ title, of }: { title: string; of: [string, string, string][] }) => (
  <div><h2>{title}</h2><ol>{of.map(([when, what, note]) => <li key={when}><small>{when}</small><b>{what}</b><span>{note}</span></li>)}</ol></div>
);

export default async function Know() {
  const [r, map] = await Promise.all([getReview(), getMapCounts()]);
  const all = questions(map.total), faq: [string, string][] = r ? [...all.slice(0, 2), ["Is GTA 6 good?", `TechPlay scored it ${r.score.toFixed(1)}, ${r.word.toLowerCase()}. ${r.conclusion}`], ...all.slice(2)] : all, half = Math.ceil(faq.length / 2);
  return (
    <Shell><Ld of={[{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }, crumbs(["Facts and FAQ", "/gta6/everything-we-know"])]} />
      <main id="main" className="vc vc--sub">
        <Head art="/gta6/card-everything.webp" pos="50% 62%" title="GTA 6 facts and FAQ">What is confirmed, what is only reported, and what is still to come. No story spoilers. Checked on {CHECKED}.</Head>
        <ul className="gtn wrap">{NUMBERS.map(([n, what]) => <li key={n}><b>{n}</b><span>{what}</span></li>)}</ul>
        <section className="gtf wrap">
          <div className="gtf__c"><Facts title="The game" of={GAME} /><Facts title="How it runs" of={RUNS} /></div>
          <div className="gtf__c"><Facts title="What comes next" of={NEXT} /><Facts title="Buying it" of={BUYING} /></div>
        </section>
        <section className="gts wrap">
          <h2>The story so far</h2>
          <div className="gtf"><Road title="Before launch" of={BEFORE} /><Road title="Since launch" of={SINCE} /></div>
        </section>
        <section className="gts wrap">
          <h2>Questions people ask</h2>
          {/* two columns that open on their own, so an answer never leaves a hole beside it */}
          <div className="gtq">{[faq.slice(0, half), faq.slice(half)].map((col, i) => <div key={i}>{col.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>)}</div>
          <p className="gtsrc">Sources: {SOURCES.map(([t, h], i) => <span key={h}>{i > 0 && ", "}<a href={h} target="_blank" rel="noopener noreferrer">{t}</a></span>)}.</p>
        </section>
        <More at="/gta6/everything-we-know" />
      </main>
    </Shell>
  );
}
