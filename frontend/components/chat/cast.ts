/* Chats and friends are private, so everyone here is invented and the panel says so. Pictures are crops of game art, the way
   players pick them. Nothing real is put in anyone's mouth. Moved here from the Social Hub when that page was removed (2026-12-24).
   The shapes follow production's Social Hub (lib/types/social.ts): conversations with messages, reactions and pictures;
   friends with their presence; friend requests; people you may know; blocked members. */
export type Line = { id: number; by: string | null; text?: string; pic?: string; at: string; day: string; react: Record<string, { n: number; me: boolean }> };
export type Friend = { name: string; pic: string | null; online: boolean; game?: string; slug?: string };
/* `older` stands for the thread's has_more: the messages "Earlier messages" brings in */
export type Conv = { id: string; name: string; kind: "direct" | "group"; unread: number; who: string[]; msgs: Line[]; older?: Line[] };
export type Person = { name: string; pic: string | null };
export type Folk = { friends: Friend[]; asks: (Person & { ago: string })[]; maybe: (Person & { mutual: number })[]; blocked: Person[]; sent: string[] };

/* The live chat's own reaction set (ChatController) */
export const EMOJI = ["\u{1F44D}", "\u{1F525}", "\u{1F602}", "\u{2764}\u{FE0F}", "\u{1F62E}", "\u{1F622}"];
const [UP, FIRE, LOL] = EMOJI;

export const FRIENDS: Friend[] = [
  { name: "Raven", pic: "/social/raven.webp", online: true, game: "Elden Ring", slug: "elden-ring" },
  { name: "Mira", pic: "/social/mira.webp", online: true, game: "Hollow Knight", slug: "hollow-knight" },
  { name: "Kilo", pic: "/social/kilo.webp", online: true },
  { name: "Echo", pic: "/social/echo.webp", online: false },
  { name: "Dusk", pic: "/social/dusk.webp", online: false },
];
export const FOLK: Folk = {
  friends: FRIENDS,
  asks: [{ name: "Vex", pic: "/social/vex.webp", ago: "2 days ago" }, { name: "Nyx", pic: "/social/nyx.webp", ago: "5 days ago" }],
  maybe: [{ name: "Juno", pic: "/social/juno.webp", mutual: 2 }, { name: "Orin", pic: "/social/orin.webp", mutual: 1 }],
  blocked: [{ name: "Sable", pic: "/social/sable.webp" }],
  sent: [],
};
/* everyone invented: their names lead to no profile */
export const CAST = new Set([...FOLK.friends, ...FOLK.asks, ...FOLK.maybe, ...FOLK.blocked].map((p) => p.name));

const m = (id: number, by: string | null, text: string, at: string, day: string, react: Line["react"] = {}): Line => ({ id, by, text, at, day, react });
export const CONVS: Conv[] = [
  { id: "g:1", name: "Friday squad", kind: "group", unread: 2, who: ["Raven", "Kilo", "Mira"],
    older: [m(20, "Kilo", "Next Friday, same time?", "19:02", "Monday"), m(21, "Mira", "I am in", "19:10", "Monday"), m(22, null, "Me too", "19:24", "Monday", { [UP]: { n: 1, me: false } })],
    msgs: [
      m(1, "Kilo", "Who is on tonight?", "20:14", "Yesterday"), m(2, "Kilo", "I can do nine", "20:14", "Yesterday"), m(3, "Mira", "Same, after dinner", "20:21", "Yesterday", { [UP]: { n: 2, me: false } }),
      m(4, null, "Count me in", "20:32", "Yesterday"), m(5, "Raven", "New patch is out, want to try it first?", "11:05", "Today", { [FIRE]: { n: 1, me: false } }), m(6, "Kilo", "Yes please", "11:09", "Today"),
    ] },
  { id: "f:Raven", name: "Raven", kind: "direct", unread: 1, who: ["Raven"], msgs: [
    { id: 7, by: "Raven", text: "Look where I got to last night", pic: "/art/stage/elden-ring.webp", at: "18:40", day: "Yesterday", react: {} },
    m(10, "Raven", "Faith first, then the rest in vigor. That is the whole build", "18:41", "Yesterday"), m(8, null, "Thanks, trying it now", "18:52", "Yesterday"),
    m(11, null, "This is so much better", "19:30", "Yesterday", { [LOL]: { n: 1, me: false } }), m(12, "Raven", "Told you", "19:33", "Yesterday"), m(9, "Raven", "Tell me when you reach the second boss", "10:02", "Today"),
  ] },
  { id: "f:Mira", name: "Mira", kind: "direct", unread: 0, who: ["Mira"], msgs: [m(13, "Mira", "Did you finish the Abyss part?", "21:10", "Tuesday"), m(14, null, "Not yet, saving it for the weekend", "21:26", "Tuesday")] },
  { id: "f:Kilo", name: "Kilo", kind: "direct", unread: 0, who: ["Kilo"], msgs: [m(15, null, "Is the co-op mod still working after the update?", "17:48", "Monday"), m(16, "Kilo", "Works fine, just start it from the launcher", "18:03", "Monday", { [UP]: { n: 1, me: true } })] },
  { id: "f:Echo", name: "Echo", kind: "direct", unread: 0, who: ["Echo"], msgs: [m(17, "Echo", "Back on Sunday, keep my spot in the squad", "09:15", "Sunday"), m(18, null, "Will do", "09:40", "Sunday")] },
];

export const PICS: Record<string, string | null | undefined> = Object.fromEntries([...FOLK.friends, ...FOLK.asks, ...FOLK.maybe, ...FOLK.blocked].map((f) => [f.name, f.pic]));
