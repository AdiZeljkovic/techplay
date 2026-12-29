import { HELP, SITE } from "./api";

export type PLink = { label: string; sub?: string; href: string; icon?: string };
export type PCol = { title?: string; links: PLink[]; wide?: boolean };
export type NavItem = { id?: string; label: string; href?: string; cols?: PCol[] };

const L = (label: string, path: string, sub?: string, icon?: string): PLink => ({ label, href: path.startsWith("http") ? path : SITE + path, sub, icon });

export const NAV: NavItem[] = [
  { id: "p-games", label: "Games", href: SITE + "/games", cols: [
    { title: "Browse", links: [L("Game Database", "/games", "Every game on record", "ql-games"), L("Studios", "/studios", "Who made what", "ql-community"), L("Game Lists", "/lists", "Rankings by the community", "backlog")] },
    { title: "By genre", links: [L("Action", "/games/genre/action"), L("RPG", "/games/genre/rpg"), L("Adventure", "/games/genre/adventure"), L("Indie", "/games/genre/indie"), L("Strategy", "/games/genre/strategy")] },
    { title: "By platform", links: [L("PC", "/games/platform/pc"), L("PlayStation", "/games/platform/playstation"), L("PS5", "/games/platform/ps5"), L("Xbox", "/games/platform/xbox"), L("Nintendo", "/games/platform/nintendo"), L("Switch", "/games/platform/switch"), L("Mobile", "/games/platform/mobile")] },
  ] },
  { label: "Releases", href: SITE + "/calendar" },
  { id: "p-news", label: "News", href: SITE + "/news", cols: [
    { title: "News", links: [L("All news", "/news"), L("Gaming", "/news/gaming"), L("Industry", "/news/industry"), L("Consoles", "/news/consoles"), L("PC", "/news/pc")] },
    { title: "More", links: [L("Opinions", "/news/opinions"), L("Interviews", "/news/interviews"), L("E-sport", "/news/e-sport"), L("Movies & TV", "/news/movies-tv")] },
    { title: "Hardware", links: [L("All hardware", "/hardware"), L("Tech news", "/hardware/news"), L("Hardware reviews", "/hardware/reviews"), L("Benchmarks", "/hardware/benchmarks")] },
    { title: "Stream", links: [L("The Feed", "/latest", "Everything published, newest first")] },
  ] },
  { id: "p-rev", label: "Reviews & Guides", href: SITE + "/reviews", cols: [
    { title: "Reviews", links: [L("All reviews", "/reviews"), L("Editor's Choice", "/reviews/editors-choice"), L("AAA Titles", "/reviews/aaa-titles"), L("Indie Gems", "/reviews/indie-gems"), L("Retro", "/reviews/retro")] },
    { title: "Guides", links: [L("All guides", "/guides"), L("Guild Wars 2 guides", "/gw2/guides"), L("Hardware guides", "/hardware/guides")] },
    { title: "How we score", links: [L("Our rating system", "/rating-system", "What the numbers mean")] },
  ] },
  { id: "p-tools", label: "Hubs & Tools", cols: [
    { title: "Game hubs", links: [L("GTA 6 Hub", "/gta6", "Map, characters, vehicles, weapons", "gta6"), L("GW2 Advisor", "/gw2", "What to do next in Guild Wars 2", "ql-mygames")] },
    { title: "Your games", links: [L("What to play next", "/backlog-advisor", "Backlog Advisor, scored from your shelf", "backlog"), L("Game Lists", "/lists", "Rankings and tier lists", "backlog")] },
  ] },
];

export const FOOTER: { title: string; links: PLink[] }[] = [
  { title: "Games", links: [L("Game Database", "/games"), L("Release Calendar", "/calendar"), L("Studios", "/studios"), L("Game Lists", "/lists")] },
  { title: "Read", links: [L("News", "/news"), L("The Feed", "/latest"), L("Reviews", "/reviews"), L("Guides", "/guides"), L("Hardware", "/hardware")] },
  { title: "Hubs & Tools", links: [L("GTA 6 Hub", "/gta6"), L("GW2 Advisor", "/gw2"), L("What to play next", "/backlog-advisor")] },
  { title: "TechPlay", links: [L("About Us", "/about"), L("Help Centre", HELP), L("Contact", "/contact"), L("Advertise With Us", "/marketing"), L("Our Rating System", "/rating-system"), L("Shop", "/shop"), L("Support Us", "/support")] },
];

export const DESTINATIONS: (PLink & { keys: string })[] = [
  { ...L("Release calendar", "/calendar", "What is coming out, by day", "ql-calendar"), keys: "releases upcoming dates" },
  { ...L("Game database", "/games", "Browse every game", "ql-games"), keys: "catalogue catalog browse" },
  { ...L("Reviews", "/reviews", "Scored by the editors", "forum"), keys: "scores" },
  { ...L("Guides", "/guides", "How-tos and walkthroughs", "backlog"), keys: "walkthrough help" },
  { ...L("Hardware", "/hardware", "Tech news, benchmarks, reviews", "ql-games"), keys: "tech gpu pc" },
  { ...L("The Feed", "/latest", "Everything published", "ql-mygames"), keys: "latest stream news" },
  { ...L("GTA 6 Hub", "/gta6", "Map, characters, vehicles, weapons", "gta6"), keys: "grand theft auto gta" },
  { ...L("GW2 Advisor", "/gw2", "What to do next in Guild Wars 2", "ql-mygames"), keys: "guild wars" },
  { ...L("What to play next", "/backlog-advisor", "Backlog Advisor", "backlog"), keys: "backlog recommendations" },
  { ...L("Studios", "/studios", "Developers and publishers", "ql-games"), keys: "developers publishers" },
  { ...L("Help Centre", HELP, "Answers and support", "forum"), keys: "support faq" },
];

/** A tool's drawing. Raise the number when a drawing changes: browsers and Cloudflare keep the file for a month. */
export const toolArt = (key: string) => `/tools/${key}.svg?v=2`;
