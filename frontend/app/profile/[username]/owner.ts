/* The one account the prototype signs in as. Kept out of the client modules so a server page reads a plain string. */
export const OWNER = "adi";

/* What only a signed-in owner gets. The live login cannot be scripted, so this is a sample and the page says so.
   Quest names, wording and XP are the live ones; which are done and the streak are made up. */
export const SAMPLE = { streak: 4, claimed: false };

export type Quest = { name: string; text: string; xp: number; now: number; of: number; done?: boolean };
export const BOARDS: { key: string; title: string; note: string; quests: Quest[] }[] = [
  { key: "today", title: "Today", note: "Resets at midnight", quests: [
    { name: "Check In", text: "Claim your streak today.", xp: 20, now: 0, of: 1 },
    { name: "Add a Game", text: "Put one more game on your shelf today.", xp: 30, now: 0, of: 1 },
    { name: "Chime In", text: "Post a comment today.", xp: 25, now: 1, of: 1, done: true },
  ] },
  { key: "week", title: "This week", note: "Resets on Monday", quests: [
    { name: "Five Days Running", text: "Keep a five-day streak alive.", xp: 60, now: 4, of: 5 },
    { name: "Back From the Backlog", text: "Start a game that has sat in your backlog.", xp: 60, now: 0, of: 1 },
    { name: "Rate a Game", text: "Give one game from your shelf a score.", xp: 60, now: 0, of: 1 },
  ] },
  { key: "first", title: "First steps", note: "One lap of the site, done once", quests: [
    { name: "Try Your Luck", text: "Enter a giveaway.", xp: 40, now: 0, of: 1 },
    { name: "First Game", text: "Put your first game on the shelf.", xp: 50, now: 1, of: 1, done: true },
    { name: "First Completion", text: "Mark your first game completed.", xp: 60, now: 1, of: 1, done: true },
  ] },
];
