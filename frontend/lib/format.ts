const TZ = "Europe/Sarajevo";

export const clean = (t?: string | null) =>
  (t ?? "")
    .replace(/&amp;/g, "&").replace(/&#0?39;|&apos;|&#x27;/gi, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, " ").trim();

const part = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...o }).format(d);
export const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
export const parseDay = (s: string) => new Date(s.slice(0, 10) + "T12:00:00Z");
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000);
export const shortDate = (s: string) => part(parseDay(s), { day: "numeric", month: "short" });
export const longDate = (s: string) => part(new Date(s), { day: "numeric", month: "short", year: "numeric" });

/* The words of the published scale (/rating-system), decided here and nowhere else. A score belongs to the band of its whole
   number: 9.6 is "Amazing", and only a 10 is a "Masterpiece". */
export const word = (v: number) => (v >= 10 ? "Masterpiece" : v >= 9 ? "Amazing" : v >= 8 ? "Great" : v >= 7 ? "Good" : v >= 5 ? "Average" : "Poor");
export const band = (v: number) => ({
  word: word(v),
  tone: v >= 8 ? "high" : v >= 6 ? "mid" : "low",
});

export function families(platforms: string[] = []) {
  const s = platforms.join(" ").toLowerCase();
  const out: string[] = [];
  if (/pc|windows|mac|linux/.test(s)) out.push("pc");
  if (/playstation|ps5|ps4/.test(s)) out.push("playstation");
  if (/xbox/.test(s)) out.push("xbox");
  if (/nintendo|switch/.test(s)) out.push("nintendo");
  return out;
}
const SHORT: Record<string, string> = { pc: "PC", playstation: "PS", xbox: "Xbox", nintendo: "Switch" };
export const platformLine = (p?: string[]) => families(p).map((f) => SHORT[f]).join(" · ") || "TBC";

/* "3 hours ago", worked out on the server, so the page renders the same text it hydrates */
export function ago(iso?: string | null) {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const u: [number, string][] = [[60, "minute"], [3600, "hour"], [86400, "day"], [604800, "week"], [2629800, "month"], [31557600, "year"]];
  let k = 0; while (k + 1 < u.length && s >= u[k + 1][0]) k++;
  const n = Math.floor(s / u[k][0]); return `${n} ${u[k][1]}${n === 1 ? "" : "s"} ago`;
}
