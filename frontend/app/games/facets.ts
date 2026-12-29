import { title, type Series } from "@/lib/games";

/* What the filter pages say to a search engine, as written for production: title, description, keywords. {Y} is this year.
   A page with its own line here belongs in an index once it holds games; every other still opens for a reader and is left out,
   because any word typed into the address would be one more thin page. */
type Copy = [string, string, string];
const GENRES: Record<string, Copy> = {
  "action": ["Best Action Games to Play in {Y}", "The best action games ranked by community rating. Fast combat, explosive set pieces and games that keep you hooked for hours.", "best action games, action games {Y}, top action games, action games ranked"],
  "rpg": ["Best RPG Games to Play in {Y}", "Top-rated RPGs ranked by players worldwide. From massive open-world epics to intimate story-driven gems — find your next RPG.", "best RPG games, top role playing games, RPG games {Y}, best JRPGs, open world RPG"],
  "adventure": ["Best Adventure Games to Play in {Y}", "The highest-rated adventure games of all time. Gripping narratives, world exploration and puzzles worth solving.", "best adventure games, top adventure games {Y}, adventure games ranked, story games"],
  "strategy": ["Best Strategy Games to Play in {Y}", "Strategy games that actually make you think. Top-rated RTS, turn-based and grand strategy titles ranked by players.", "best strategy games, top strategy games {Y}, RTS games, turn-based strategy, grand strategy"],
  "shooter": ["Best Shooter Games to Play in {Y}", "Top FPS and TPS games ranked by community score. Competitive multiplayer, tactical shooters and solo campaigns worth playing.", "best shooter games, best FPS games {Y}, top FPS games, best TPS games, shooter games ranked"],
  "puzzle": ["Best Puzzle Games to Play in {Y}", "The most satisfying puzzle games ranked by players. Logic challenges, mind-bending mechanics and games that reward patience.", "best puzzle games, top puzzle games {Y}, puzzle games ranked, logic games, brain teasers"],
  "horror": ["Best Horror Games to Play in {Y}", "The scariest and highest-rated horror games. Survival horror, psychological thrillers and atmospheric dread — ranked by players.", "best horror games, scariest games {Y}, survival horror games, horror games ranked, psychological horror"],
  "indie": ["Best Indie Games to Play in {Y}", "The best indie games ranked by community rating. Hidden gems, award-winners and small studio titles that outshine AAA releases.", "best indie games, top indie games {Y}, indie games ranked, hidden gem games, best indie {Y}"],
  "platformer": ["Best Platformer Games to Play in {Y}", "Top-rated platformers from all eras. Classic side-scrollers, 3D platformers and modern indie hits — ranked by players.", "best platformer games, top platform games {Y}, best side scrollers, 3D platformer games"],
  "simulation": ["Best Simulation Games to Play in {Y}", "The highest-rated simulation games. City builders, life sims, farming and management games — ranked by the community.", "best simulation games, top sim games {Y}, city builder games, life simulation, management games"],
  "racing": ["Best Racing Games to Play in {Y}", "Top-rated racing games from arcade fun to serious simulation. The fastest and most celebrated titles ranked by players.", "best racing games, top racing games {Y}, racing simulation games, arcade racing games"],
  "sports": ["Best Sports Games to Play in {Y}", "The highest-rated sports games across every discipline. Football, basketball, tennis and more — ranked by community score.", "best sports games, top sports games {Y}, football games, basketball games, sports games ranked"],
  "fighting": ["Best Fighting Games to Play in {Y}", "Top fighting games ranked by players. From beginner-friendly entries to deep competitive titles — the best in the genre.", "best fighting games, top fighting games {Y}, fighting games ranked, best 1v1 games"],
  "casual": ["Best Casual Games to Play in {Y}", "Top-rated casual games for every type of player. Easy to pick up, hard to put down — ranked by community rating.", "best casual games, top casual games {Y}, easy games, relaxing games, casual games ranked"],
};
const PLATFORMS: Record<string, Copy> = {
  "pc": ["Best PC Games to Play in {Y}", "The highest-rated PC games ranked by community score. From indie games to the biggest releases, with every score and release date.", "best PC games, top PC games {Y}, best games on PC, PC gaming, Steam games ranked"],
  "playstation": ["Best PlayStation Games to Play in {Y}", "Top-rated PlayStation games across PS4 and PS5. Exclusives, multiplatform hits and hidden gems — ranked by players.", "best PlayStation games, best PS5 games {Y}, best PS4 games, PlayStation exclusives, top PlayStation games"],
  "xbox": ["Best Xbox Games to Play in {Y}", "The best Xbox games ranked by community rating. Exclusives and multiplatform games for Xbox Series X|S, Xbox One and Xbox 360.", "best Xbox games, best Xbox Series X games {Y}, Xbox Game Pass games, top Xbox games, Xbox exclusives"],
  "nintendo": ["Best Nintendo Games to Play in {Y}", "Top-rated Nintendo games ranked by players. From the NES and the Wii to Switch and Switch 2.", "best Nintendo games, best Nintendo Switch games {Y}, Nintendo exclusives, top Switch games"],
  "ps5": ["Best PS5 Games to Play in {Y}", "The best PS5 games ranked by what players score them, exclusives and multiplatform games alike, with release dates and scores.", "best PS5 games, best PlayStation 5 games {Y}, top PS5 games, PS5 exclusives"],
  "switch": ["Best Nintendo Switch Games to Play in {Y}", "The best Nintendo Switch games ranked by what players score them: Zelda, Mario, indie games and the classics you can play on it.", "best Nintendo Switch games, best Switch games {Y}, top Switch games, Switch exclusives"],
  "mobile": ["Best Mobile Games to Play in {Y}", "The highest-rated mobile games for iOS and Android. From puzzle classics to full console games on a phone.", "best mobile games, best iOS games {Y}, best Android games {Y}, top mobile games, mobile gaming"],
};
const TAGS: Record<string, Copy> = {
  "open-world": ["Best Open World Games to Play in {Y}", "The highest-rated open world games ranked by players. Massive maps, freedom of exploration and hundreds of hours of content.", "best open world games, top open world games {Y}, open world RPG, sandbox games, exploration games"],
  "multiplayer": ["Best Multiplayer Games to Play in {Y}", "Top-rated multiplayer games ranked by community score. Co-op, competitive and MMO titles worth playing with others.", "best multiplayer games, top multiplayer games {Y}, online games, co-op games, best PvP games"],
  "singleplayer": ["Best Single-Player Games to Play in {Y}", "The best single-player games for solo play. Story-driven, immersive and rewarding experiences ranked by community rating.", "best single player games, top singleplayer games {Y}, solo games, story games, offline games"],
  "co-op": ["Best Co-op Games to Play in {Y}", "Top-rated co-op games to play with friends. Local and online co-op titles ranked by players — from couch to cross-platform.", "best co-op games, top co-op games {Y}, couch co-op games, online co-op games, games to play with friends"],
  "story-rich": ["Best Story-Rich Games to Play in {Y}", "Games with unforgettable narratives ranked by community score. If story matters to you, start here.", "best story games, top narrative games {Y}, story rich games, best game stories, narrative driven games"],
  "survival": ["Best Survival Games to Play in {Y}", "The highest-rated survival games ranked by players. Base building, crafting and staying alive — the best in the genre.", "best survival games, top survival games {Y}, crafting games, base building games, survival crafting"],
  "roguelike": ["Best Roguelike Games to Play in {Y}", "Top roguelike and roguelite games ranked by community rating. Permadeath, procedural generation and addictive runs.", "best roguelike games, top roguelite games {Y}, roguelike games ranked, best roguelites, permadeath games"],
  "souls-like": ["Best Souls-like Games to Play in {Y}", "The highest-rated souls-like games ranked by players. Challenging combat, intricate lore and the satisfaction of finally winning.", "best souls-like games, top soulslike games {Y}, FromSoftware style games, difficult games, challenging games"],
  "metroidvania": ["Best Metroidvania Games to Play in {Y}", "Top-rated metroidvania games ranked by community score. Interconnected maps, ability gates and the joy of backtracking.", "best metroidvania games, top metroidvania {Y}, metroidvania ranked, action platformer games"],
  "stealth": ["Best Stealth Games to Play in {Y}", "The best stealth games ranked by players. Infiltration, patience and the satisfaction of an invisible run.", "best stealth games, top stealth games {Y}, stealth action games, espionage games, ninja games"],
  "sandbox": ["Best Sandbox Games to Play in {Y}", "Top sandbox games with full creative freedom. Build, explore and play your way — ranked by community rating.", "best sandbox games, top sandbox games {Y}, creative games, building games, open-ended games"],
  "first-person": ["Best First-Person Games to Play in {Y}", "The highest-rated first-person games. FPS, immersive sims and walking sims — all viewed through your own eyes.", "best first person games, top FPS games {Y}, first person shooters, immersive sim games"],
  "anime": ["Best Anime Games to Play in {Y}", "Top-rated anime-style games ranked by community score. JRPGs, visual novels and action games with anime aesthetics.", "best anime games, top anime games {Y}, JRPG games, anime style games, anime video games ranked"],
  "pixel-graphics": ["Best Pixel Art Games to Play in {Y}", "The highest-rated pixel art games ranked by players. Retro aesthetics, modern gameplay and incredible indie craftsmanship.", "best pixel art games, top pixel games {Y}, retro games, 8-bit games, pixel indie games"],
  "post-apocalyptic": ["Best Post-Apocalyptic Games to Play in {Y}", "Top post-apocalyptic games ranked by community rating. Wastelands, survival and stories of humanity's last stand.", "best post apocalyptic games, top post-apocalyptic games {Y}, wasteland games, apocalypse games ranked"],
  "fantasy": ["Best Fantasy Games to Play in {Y}", "The highest-rated fantasy games ranked by players. Swords, sorcery and worlds worth getting lost in — from tabletop-inspired RPGs to modern epics.", "best fantasy games, top fantasy games {Y}, fantasy RPG, high fantasy games, magic games"],
  "sci-fi": ["Best Sci-Fi Games to Play in {Y}", "Top-rated science fiction games ranked by community score. Space opera, cyberpunk and hard sci-fi, from first contact to the far future.", "best sci-fi games, top science fiction games {Y}, space games, cyberpunk games, futuristic games"],
  "third-person": ["Best Third-Person Games to Play in {Y}", "The best third-person games ranked by players. Over-the-shoulder shooters, action-adventures and everything played from just behind the hero.", "best third person games, top third-person games {Y}, over the shoulder games, third person shooters, action adventure games"],
  "turn-based": ["Best Turn-Based Games to Play in {Y}", "Top turn-based games ranked by community rating. Tactics, strategy and RPGs where thinking beats reflexes and every move counts.", "best turn based games, top turn-based games {Y}, turn based strategy, tactical RPG, turn based RPG"],
  "hack-and-slash": ["Best Hack and Slash Games to Play in {Y}", "The highest-rated hack and slash games ranked by players. Combos, crowds and weapons that clear a room — the best the genre has.", "best hack and slash games, top hack and slash games {Y}, character action games, beat em up games, combo games"],
};

export type Say = { title: string; h1: string; description: string; keywords?: string; own: boolean };
const CURATED: Record<string, Record<string, Copy>> = { genre: GENRES, platform: PLATFORMS, tag: TAGS };

export function sayFacet(kind: string, value: string): Say {
  /* In December people already look for next year's lists, as the page titles in the admin do ({year}, PageSeo) */
  const now = new Date(), Y = String(now.getFullYear() + (now.getMonth() === 11 ? 1 : 0)), fill = (s: string) => s.replaceAll("{Y}", Y);
  if (kind === "year") {
    const n = Number(value), year = now.getFullYear(), t = n > year ? `New Games of ${value}` : `Best Games of ${value}`;
    if (n > year) return { title: `${t}: Release Dates and Most Wanted`, h1: t, description: `The games coming out in ${value}, the most looked-up first, with release dates and platforms. Open one for its trailer, or set a reminder for the day it lands.`, keywords: `new games ${value}, upcoming games ${value}, ${value} game releases, game release dates ${value}`, own: n <= year + 1 };
    const d = n === year ? `The best games of ${value} so far, ranked by what players score them. The order moves as new games come out and more people vote.` : n >= 2020 ? `The best games released in ${value}, ranked by community rating. Revisit the standout titles and hidden gems from ${value}.` : `The highest-rated games from ${value}. A definitive look back at the titles that defined that year in gaming.`;
    /* only the years games have existed in */
    return { title: t, h1: t, description: d, keywords: `best games of ${value}, top games ${value}, game of the year ${value}, best video games ${value}, ${value} games ranked`, own: n >= 1972 };
  }
  const c = Object.hasOwn(CURATED[kind] ?? {}, value) ? CURATED[kind][value] : null;
  if (c) return { title: fill(c[0]), h1: fill(c[0]).replace(` to Play in ${Y}`, ""), description: fill(c[1]), keywords: fill(c[2]), own: true };
  const n = title(value), on = kind === "platform" ? `Best Games on ${n}` : `Best ${n} Games`;
  return { title: `${on} to Play in ${Y}`, h1: on, description: kind === "platform" ? `The best games on ${n}, ranked by community rating. Browse top-rated titles on TechPlay.` : `The best ${n.toLowerCase()} games ranked by community rating. Browse top-rated titles on TechPlay.`, own: false };
}

/* Four thousand series cannot be written by hand, so theirs is put together from what the catalogue holds about each */
export function saySeries(s: Series): Say {
  const n = s.games_count, span = !s.first_year ? "" : !s.last_year || s.last_year === s.first_year ? `${s.first_year}` : `${s.first_year} and ${s.last_year}`;
  const d = [`Every ${s.name} game in the TechPlay catalogue`, n > 1 ? `: ${n} entries` : "", span ? ` released ${span.includes("and") ? "between" : "in"} ${span}` : "", s.platforms.length ? `, on ${s.platforms.slice(0, 3).join(", ")}` : "", ". Listed in release order, with dates, platforms and scores."].join("");
  return { title: `${s.name} Games in Order: All ${n} by Release Date`, h1: /\bseries$/i.test(s.name) ? s.name : `${s.name} Games in Order`, description: d, own: n >= 3 && s.described_count >= 1 };
}
