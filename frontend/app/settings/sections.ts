export const SECTIONS = [
  ["profile", "Profile", "Your name and picture"],
  ["connections", "Connections", "Steam, Xbox, PlayStation and the rest"],
  ["library", "Library", "What lands on your shelf by itself"],
  ["look", "Appearance", "Light or dark"],
  ["privacy", "Privacy", "Who can open your profile"],
  ["security", "Security", "Your password"],
  ["data", "Your data", "Export it or delete it"],
] as const;
export type Section = (typeof SECTIONS)[number][0];

/* The address decides. Steam, Discord and Google send a member back with a flag, and Discord and Google leave the section out,
   so any of their flags means Connections. "account" is what the data section was called on the site before, "notifications" the library one. */
export function sectionOf(q: Record<string, string | string[] | undefined>): Section {
  const s = q.section === "account" ? "data" : q.section === "notifications" ? "library" : q.section;
  if (SECTIONS.some(([k]) => k === s)) return s as Section;
  return ["steam_connected", "steam_error", "discord", "google", "error"].some((k) => q[k]) ? "connections" : "profile";
}
