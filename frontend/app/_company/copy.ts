/* What the About page says. The page is built to the owner's own mockup of 2026-12-27, and the words are the mockup's.
   Numbers (writers, articles, games, studios) are counted by the server and set into the sentences by the page. */

/* The company behind the site, its newsroom and its phone. The admin's Settings page is where they are changed (lib/site.ts reads
   it); what stands here is used when the API does not answer, and is what the legal documents in legal/docs.json are written with. */
export const PUBLISHER = { name: "Futura Digital LLC", street: "75 E 3rd St, Ste 7", city: "Sheridan", region: "WY", postal: "82801", country: "US" };
export const NEWSROOM = "Sarajevo, Bosnia and Herzegovina";
export const PHONE = "+387 62 574 783";
export const SINCE = "2021";

export const HERO = {
  eye: "About TechPlay",
  head: ["We play what", "we write about"],
  lede: "TechPlay pairs independent gaming journalism with a free library for the games you own.",
  alt: "A figure in a red cape that carries the TechPlay mark looks over a valley towards a red moon",
};

export const NAV: [string, string][] = [
  ["Our story", "#story"],
  ["What we cover", "#cover"],
  ["Team", "#team"],
  ["Platform", "#platform"],
  ["Editorial policy", "#editorial"],
  ["Partnerships", "#partnerships"],
  ["Contact", "#contact"],
];

/* {n} is the number of writers, written out; {city}, {since} and {company} come from the settings. The first paragraph is the mockup's. The second was added on 2026-12-27, when the
   owner asked for more text here; each of its statements is one the live About and Advertise pages already make. */
export const WHO = {
  head: "Who we are",
  text: "We\u2019re a team of {n} writers and editors based in {city}. Since {since}, we\u2019ve covered games and hardware for readers around the world.",
  more: "TechPlay is independent. No game publisher stands behind it, every story carries its writer\u2019s name, and every review is scored on one published scale of 1 to 10. Beside the newsroom we build the platform: a database of games and studios, and a free library that reads your games from five stores into one place.",
  alt: "A black TechPlay notebook with a red band, a pen, a white gamepad and a keyboard on a dark desk",
};
export const AIMS: { name: string; text: string }[] = [
  { name: "Our mission", text: "Help you decide which games deserve your time and which gear is worth your money." },
  { name: "Our vision", text: "Give you one place to discover your next game and remember every one you\u2019ve played." },
];

export const COVER_HEAD = "What we cover";
/* One picture per desk, each showing the desk itself: a newspaper, a scored game, a graphics card, a map with a route. They are
   our own renders (scripts/company/desk.py); the stories on the newspaper and the game and its score are the site's own. */
export const DESKS: { name: string; text: string; href: string; src: string; alt: string }[] = [
  { name: "News", text: "Release dates, studio updates and the stories behind them.", href: "/news", src: "/about/news.webp", alt: "A folded TechPlay newspaper and a red pencil on a dark desk" },
  { name: "Reviews", text: "What works, what falls short and who each game is for.", href: "/reviews", src: "/about/reviews.webp", alt: "A game in its case with a red disc on it that shows the score" },
  { name: "Hardware", text: "Hands-on tests of the gear we use at our desks and on the go.", href: "/hardware", src: "/about/hardware.webp", alt: "A graphics card with three fans and two memory sticks" },
  { name: "Guides", text: "Walkthroughs, builds and fixes for when you get stuck.", href: "/guides", src: "/about/guides.webp", alt: "A map with a marked route, a pin at its start and a compass" },
];

export const TEAM_HEAD = "Our editorial team";
/* the roles the server gives the two people who lead the site; they get the larger cards, the editor first */
export const CHIEF = "Editor-in-Chief";
export const LEADS: string[] = [CHIEF, "Managing Editor"];
/* the role shown for a writer the server returns without one */
export const NO_ROLE = "Contributor";
export const MAIL = "redakcija@techplay.gg";
/* the inboxes the site uses until others are entered under Settings */
export const MAILS = { editorial: MAIL, marketing: "marketing@techplay.gg", support: "support@techplay.gg", privacy: "privacy@techplay.gg" };
export const JOIN = { head: "Write for us", text: "Send your pitch to the editors." };

export const BASE = {
  eye: "The platform",
  head: "The games database",
  text: "Browse games by genre, platform or release date, and see who made each one and what else they have made.",
  more: ["Explore the database", "/games"] as [string, string],
  alt: "A white handheld console with two game discs behind it and a red TechPlay cartridge beside it",
};
export const LIB = {
  head: "One library, five stores",
  text: "Connect your accounts for free to see what you own, track your playtime and pick your next game.",
  more: ["Build your library", "/register"] as [string, string],
};
export const STORES = [["steam", "Steam"], ["xbox", "Xbox"], ["playstation", "PlayStation"], ["gog", "GOG"], ["epic", "Epic Games"]] as const;

export const EDIT_HEAD = "Editorial independence";
export const EDIT_MORE: [string, string] = ["How we rate games", "/rating-system"];
export const RULES: { name: string; text: string }[] = [
  { name: "Editors make the calls", text: "Our editors choose what to cover. Advertisers have no say in a review or its score." },
  { name: "Clear sponsorship labels", text: "We label paid stories and name the sponsor at the top of each one." },
  { name: "Visible corrections", text: "When we get a fact wrong, we update the article and explain what changed." },
];
/* How a game reaches a review and what it may not bring with it: the owner's own answers of 2026-12-29 */
export const PRACTICE: { name: string; text: string }[] = [
  { name: "We get review copies free", text: "Publishers and developers send us most of the games we review. A free copy buys a look at the game, never a score." },
  { name: "Store links pay us nothing", text: "We earn no commission when you buy a game through a link on TechPlay, so we gain nothing by talking you into it." },
  { name: "No favours for a better score", text: "We do not accept gifts or paid trips offered to change what we think of a game or the number we give it." },
  { name: "We score finished games", text: "A game in Early Access can still change, so we no longer score one. Our few older Early Access reviews say so in the title." },
  { name: "Written by people", text: "We do not use AI to write our articles or reviews. The name on a review belongs to the person who played the game." },
];
export const FIRM: { name: string; text: string; more: [string, string] }[] = [
  { name: "Publisher & ownership", text: "{company} publishes TechPlay and looks after hosting, legal matters and partnerships. The newsroom works from {city}.", more: ["Company details", "/impressum"] },
  { name: "How we\u2019re funded", text: "Advertising pays for TechPlay. It does not buy a say in a review or its score.", more: ["Advertise with us", "/marketing"] },
];

export const PART = {
  eye: "Partnerships",
  head: "Work with TechPlay",
  text: "Reach players who research games and hardware before they buy. Our commercial team handles every campaign separately from the newsroom.",
  more: ["Advertising options", "/marketing"] as [string, string],
};
/* The four ways are the mockup's. The line under each is what the live Advertise page says about it. */
export const WAYS: { name: string; text: string }[] = [
  { name: "Display advertising", text: "Standard ad sizes, with a limit on how many appear on one page." },
  { name: "Sponsored stories", text: "Your announcement, written up properly and labelled as sponsored. We say what a product does. We do not say it is good." },
  { name: "Video & social", text: "Short-form video and social posts, produced with you and published on our channels." },
  { name: "Giveaways", text: "You supply the keys or the hardware. We run the entries and the draw, and we contact the winners." },
];

export const TOUCH = {
  eye: "Contact",
  head: "Get in touch",
  text: "Have a tip, a correction or a project in mind?",
  more: ["Contact us", "/contact"] as [string, string],
  alt: "The TechPlay mark as a red sign standing on a dark floor",
};
/* the three desks and what each one handles, as the Contact page lists them */
export const INBOX: [string, string, keyof typeof MAILS][] = [
  ["Editorial", "News tips, review requests, press releases and corrections.", "editorial"],
  ["Partnerships", "Advertising, sponsorships and partnerships, kept separate from the newsroom.", "marketing"],
  ["Support", "Account problems, a library that will not sync, anything that is broken.", "support"],
];
