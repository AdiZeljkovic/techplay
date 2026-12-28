import maps from "./insights.json";
import type { AchRow, Hero } from "./hero";

/* The live advisor's rules and arithmetic, moved to the browser so a preview can run them without a server.
   Wording, base scores, weights, confidence and time estimates are copied from Gw2RuleSeeder. One rule is new: insights-on-map, which is what gives an evening a route. */
export type Confidence = "confirmed" | "high" | "medium" | "needs_confirmation";
export type Reward = { kind: string; amount?: number; name?: string; region?: string };
export type Point = { id: number; at: [number, number]; wp: string | null; code: string | null; far: number | null };
export type MapInsights = { id: number; name: string; slug: string; region: string; label: string; rect: [[number, number], [number, number]]; points: Point[] };
export type Stop = Point & { map: string };
export type TrackRef = { id: number; name: string; region: string; background: string | null; costs: number[]; names: string[]; icons: (string | null)[] };
export type Track = TrackRef & { paid: number };
export type Objective = { id: number; title: string; track: string; acclaim: number; current: number; target: number; claimed: boolean; period: "daily" | "weekly" };
export type Nearly = { id: number; name: string; current: number; max: number; points: number; region: string | null; requirement: string; steps: string[] | null; done: number[]; icon: string | null };
export type Gear = { character: string; ascended: number; total: number; below: { slot: string; rarity: string }[]; empty: string[]; agony: number; fractal: number; disciplines: number };
export type Snapshot = {
  who: string; source: "sample" | "key";
  vault: Objective[] | null; weekly: { current: number; target: number } | null;
  regions: { region: string; earned: number; spent: number }[];
  tracks: Track[]; nearly: Nearly[];
  mounts: { have: string[]; all: Record<string, string> } | null;
  gear: Gear | null; unlocked: number[] | null; hero: Hero | null; ach: AchRow[] | null;
};
export type Step = {
  rule: string; subject: string; domain: string; title: string; body: string; confidence: Confidence; band: string; blockers: string[]; pushes: string[]; goals: string[];
  lo: number | null; hi: number | null; score: number; rewards: Reward[]; icon?: string | null; background?: string | null; wiki?: string;
  progress?: { current: number; target: number; unit: string | null }; left?: string[]; total?: number; action?: { href: string; label: string }; stops?: Stop[]; ask?: boolean;
};
export type Plan = { minutes: number | null; steps: (Step & { start: number | null; cost: number | null })[]; extra: Step[]; rewards: { kind: string; amount?: number; names?: string[] }[]; spent: number; free: number | null };

export const CONFIDENCE: Record<Confidence, string> = { confirmed: "Confirmed", high: "Very likely", medium: "Worth doing", needs_confirmation: "Worth a look" };
export const GOALS = [["what-next", "Just tell me what to do"], ["first-ascended-set", "Finish an ascended set"], ["fractals", "Get further in fractals"], ["masteries", "Spend my mastery points"], ["mounts", "Unlock the mounts I am missing"], ["raid-entry", "Start raiding"]] as const;
export const AVOID = [["vault", "Wizard's Vault"], ["achievements", "Achievements"], ["masteries", "Masteries"], ["gear", "Gear"], ["fractals", "Fractals"]] as const;
export const TIMES = [[30, "30 minutes"], [60, "1 hour"], [120, "2 hours"], [null, "Long session"]] as const;
export const TIER_4 = 150;

/* Proposed, not on the live site yet: three to six minutes a stop. Like every other estimate here it is ours, and the page says so. */
export const STOP_LO = 3, STOP_HI = 6;

const CERTAINTY: Record<Confidence, number> = { confirmed: 1.3, high: 1.15, medium: 1, needs_confirmation: .6 };
const GOAL_RELEVANCE = 35, BLOCKED = .7, MOST_STEPS = 6;
const wiki = (name: string) => `https://wiki.guildwars2.com/index.php?title=Special%3ASearch&search=${encodeURIComponent(name)}&go=Go`;
const fill = (t: string, f: Record<string, unknown>) => t.replace(/\{(\w+)\}/g, (_, k) => String(f[k] ?? ""));
const s = (n: number, one: string, many = `${one}s`) => n === 1 ? one : many;

type Rule = { key: string; domain: string; title: string; body: string; base: number; w?: Record<string, number>; conf: Confidence; band: string; lo: number | null; hi: number | null; goals: string[] };
const RULES: Record<string, Rule> = Object.fromEntries(([
  { key: "vault-unclaimed-acclaim", domain: "vault", title: "Collect {acclaim} Astral Acclaim you have already earned", body: "You have finished {count} Wizard's Vault {objective} without claiming the reward, starting with \"{first}\". It costs nothing but opening the vault, and it is lost at the next reset.", base: 95, w: { acclaim: .05 }, conf: "confirmed", band: "quick", lo: 1, hi: 2, goals: [] },
  { key: "vault-open-objective", domain: "vault", title: "{title}", body: "A {period} Wizard's Vault objective worth {acclaim} Astral Acclaim. You are at {current} of {target}.", base: 70, w: { acclaim: .1 }, conf: "confirmed", band: "quick", lo: 10, hi: 20, goals: [] },
  { key: "achievement-one-step-away", domain: "achievements", title: "Finish {name}, {remaining} {step} left", body: "You are at {current} of {max}. {next_step}{mastery_note}", base: 72, w: { remaining: -6 }, conf: "high", band: "quick", lo: 10, hi: 25, goals: ["what-next"] },
  { key: "achievement-nearly-done", domain: "achievements", title: "Close on {name}", body: "{current} of {max} done, so {remaining} to go. {next_step}{mastery_note}", base: 50, w: { remaining: -2 }, conf: "medium", band: "session", lo: 25, hi: 60, goals: ["what-next"] },
  { key: "mastery-tier-affordable", domain: "masteries", title: "{tier} on {track} costs {cost} {point}", body: "You have {unspent} unspent {region} points, so this leaves {left_over}. It is tier {buying_tier} of {tiers} on that track, and it needs the track filled with experience as well as the points.", base: 78, w: { cost: -1.5 }, conf: "high", band: "quick", lo: 2, hi: 5, goals: ["masteries", "what-next"] },
  { key: "mastery-unspent-points", domain: "masteries", title: "Spend {unspent} {region} mastery {point}", body: "You have earned {earned} mastery points in {region} and spent {spent}. Points are region-locked, so these {unspent} can only go into {region} tracks.", base: 66, w: { unspent: 1.2 }, conf: "high", band: "quick", lo: 2, hi: 5, goals: ["masteries", "what-next"] },
  { key: "insights-on-map", domain: "masteries", title: "Collect mastery insights in {map}", body: "{left} {insight} still open on this map, and each one pays a {region} mastery point. Every stop is a real spot with the nearest waypoint beside it.", base: 74, conf: "confirmed", band: "quick", lo: STOP_LO, hi: STOP_HI, goals: ["masteries", "what-next"] },
  { key: "mounts-not-unlocked", domain: "mounts", title: "Unlock the {mount}", body: "You have {unlocked} of the {total} mount types. Each one changes how you move through the world permanently, which is why they outlast most gear goals.", base: 52, conf: "confirmed", band: "long", lo: 60, hi: 240, goals: ["mounts", "what-next"] },
  { key: "gear-slot-below-ascended", domain: "gear", title: "Upgrade the {slot} on {character}", body: "It is {rarity} while {ascended} of {total} core slots are already ascended. Closing this one leaves {remaining} to go.", base: 58, w: { ascended: 1 }, conf: "medium", band: "session", lo: 40, hi: 120, goals: ["first-ascended-set", "fractals", "raid-entry"] },
  { key: "gear-empty-core-slot", domain: "gear", title: "Nothing equipped in the {slot} on {character}", body: "That slot is empty, so it is contributing no stats at all. Anything in it beats nothing.", base: 80, conf: "high", band: "quick", lo: 5, hi: 15, goals: ["first-ascended-set", "fractals", "raid-entry", "what-next"] },
  { key: "fractals-agony-for-tier-4", domain: "fractals", title: "{short} more Agony Resistance for Tier 4 fractals", body: "{character} has {have} Agony Resistance from worn infusions, against the {target} that Tier 4 groups ask for.", base: 55, w: { fractal_level: .4 }, conf: "high", band: "long", lo: 45, hi: 90, goals: ["fractals"] },
  { key: "fractals-agony-active-player", domain: "fractals", title: "Agony Resistance is what is holding your fractal level back", body: "You are at fractal level {fractal_level} with {have} Agony Resistance. Tier 4 wants {target}, so {short} more is the next real step.", base: 76, conf: "high", band: "session", lo: 45, hi: 90, goals: ["fractals"] },
  { key: "gear-no-crafting-discipline", domain: "gear", title: "Is {character} meant to have no active crafting discipline?", body: "Ascended armour and weapons are crafted, so without one the {slot} and every other armour slot has to come from elsewhere.", base: 45, conf: "needs_confirmation", band: "long", lo: 60, hi: 180, goals: ["first-ascended-set"] },
] as Rule[]).map((r) => [r.key, r]));

type Signal = { rule: Rule; subject: string; facts: Record<string, any>; blockers?: string[]; pushes?: string[]; extra?: Partial<Step> };

const unspent = (r: { earned: number; spent: number }) => r.earned - r.spent;
const nextCost = (t: Track) => t.costs[t.paid] ?? null;

function affordable(snap: Snapshot, region: string, have: number) {
  return snap.tracks.filter((t) => t.region === region && t.paid < t.costs.length && (nextCost(t) ?? 1e9) <= have).sort((a, b) => (nextCost(a) ?? 0) - (nextCost(b) ?? 0) || a.id - b.id);
}

/* Where another point would actually unblock something: a region with a track left, whose spare points do not cover the cheapest next tier */
function neededRegions(snap: Snapshot) {
  const cheapest: Record<string, number> = {};
  for (const t of snap.tracks) { const c = nextCost(t); if (c !== null) cheapest[t.region] = Math.min(cheapest[t.region] ?? 1e9, c); }
  return Object.keys(cheapest).filter((r) => { const u = snap.regions.find((x) => x.region === r); return (u ? unspent(u) : 0) < cheapest[r]; });
}

export function openMaps(snap: Snapshot): (MapInsights & { open: Point[] })[] {
  const done = new Set(snap.unlocked ?? []), want = neededRegions(snap);
  return (maps as unknown as MapInsights[]).map((m) => ({ ...m, open: m.points.filter((p) => !done.has(p.id)) })).filter((m) => m.open.length)
    .sort((a, b) => Number(want.includes(b.label)) - Number(want.includes(a.label)) || b.open.length - a.open.length || a.id - b.id);
}

/* A second map only if it is next door. A route that crosses the world is two evenings. */
function evening(open: ReturnType<typeof openMaps>) {
  const first = open[0]; if (!first) return [];
  const mid = (m: MapInsights) => [(m.rect[0][0] + m.rect[1][0]) / 2, (m.rect[0][1] + m.rect[1][1]) / 2], a = mid(first);
  const near = open.slice(1).filter((m) => m.label === first.label).sort((x, y) => Math.hypot(mid(x)[0] - a[0], mid(x)[1] - a[1]) - Math.hypot(mid(y)[0] - a[0], mid(y)[1] - a[1]))[0];
  return near ? [first, near] : [first];
}

/* Walk the nearest open spot next, so the route is one you would actually walk */
function walk(points: Point[]) {
  const left = [...points], out: Point[] = [];
  let at = left.reduce((a, b) => (b.far ?? 1e9) < (a.far ?? 1e9) ? b : a, left[0]);
  while (left.length) { left.splice(left.indexOf(at), 1); out.push(at); const from = at; if (left.length) at = left.reduce((a, b) => Math.hypot(b.at[0] - from.at[0], b.at[1] - from.at[1]) < Math.hypot(a.at[0] - from.at[0], a.at[1] - from.at[1]) ? b : a, left[0]); }
  return out;
}

function produce(snap: Snapshot): Signal[] {
  const out: Signal[] = [], R = RULES;
  const vault = snap.vault ?? [], isDone = (o: Objective) => o.current >= o.target;

  const waiting = vault.filter((o) => isDone(o) && !o.claimed);
  if (waiting.length) { const acclaim = waiting.reduce((n, o) => n + o.acclaim, 0); out.push({ rule: R["vault-unclaimed-acclaim"], subject: "vault:unclaimed", facts: { acclaim, count: waiting.length, objective: s(waiting.length, "objective"), first: waiting[0].title }, pushes: ["astral_acclaim"], extra: { rewards: [{ kind: "acclaim", amount: acclaim }] } }); }

  const open = vault.filter((o) => !isDone(o)).sort((a, b) => Number(a.period !== "weekly") - Number(b.period !== "weekly") || b.acclaim - a.acclaim).slice(0, 4);
  for (const o of open) out.push({ rule: R["vault-open-objective"], subject: `vault:${o.period}:${o.id}`, facts: { ...o }, pushes: ["astral_acclaim"], extra: { wiki: wiki("Wizard's Vault"), progress: { current: o.current, target: o.target, unit: null }, rewards: [{ kind: "acclaim", amount: o.acclaim }] } });

  const needed = neededRegions(snap);
  const wins = [...snap.nearly].sort((a, b) => Number(needed.includes(b.region ?? "")) - Number(needed.includes(a.region ?? ""))).slice(0, 6);
  for (const w of wins) {
    const left = (w.steps ?? []).filter((t, i) => t && !w.done.includes(i)), remaining = w.max - w.current, wanted = !!w.region && needed.includes(w.region);
    const next = left[0] ? `Next: ${left[0].replace(/\.$/, "")}.` : w.requirement;
    const note = wanted ? ` It also pays a ${w.region} mastery point, and you have ${w.region} tracks that are short of points.` : "";
    const base = { subject: `achievement:${w.id}`, facts: { name: w.name, remaining, current: w.current, max: w.max, step: s(remaining, "step"), next_step: next, mastery_note: note }, pushes: wanted ? ["achievement_points", "masteries"] : ["achievement_points"], extra: { icon: w.icon, wiki: wiki(w.name), progress: { current: w.current, target: w.max, unit: null }, left: left.length ? left : undefined, total: w.steps?.length, rewards: [...(w.points ? [{ kind: "ap", amount: w.points }] : []), ...(w.region ? [{ kind: "mastery_point", amount: 1, region: w.region }] : [])] } };
    if (snap.nearly.some((x) => x.max - x.current === 1)) out.push({ rule: R["achievement-one-step-away"], ...base });
    if (snap.nearly.filter((x) => x.current / x.max >= .8).length >= 3) out.push({ rule: R["achievement-nearly-done"], ...base });
  }

  let tiers = 0;
  for (const r of snap.regions) {
    const have = unspent(r); if (have < 1) continue;
    const t = affordable(snap, r.region, have)[0]; if (!t) continue;
    tiers++;
    const cost = nextCost(t) as number, name = t.names[t.paid] || "the next tier";
    out.push({ rule: R["mastery-tier-affordable"], subject: `mastery_track:${t.id}`, facts: { track: t.name, region: r.region, tier: name, cost, unspent: have, left_over: have - cost, buying_tier: t.paid + 1, tiers: t.costs.length, point: s(cost, "point") }, pushes: [`mastery:${r.region}`], extra: { icon: t.icons[t.paid] ?? t.icons[0], background: t.background, wiki: wiki(t.name), progress: { current: t.paid, target: t.costs.length, unit: "tiers" }, action: { href: "/gw2/database/masteries", label: "Open masteries" }, rewards: [{ kind: "mastery_tier", name }] } });
  }
  if (!tiers) for (const r of snap.regions) { const have = unspent(r); if (have >= 2) out.push({ rule: R["mastery-unspent-points"], subject: `region:${r.region}`, facts: { region: r.region, unspent: have, earned: r.earned, spent: r.spent, point: s(have, "point") }, pushes: [`mastery:${r.region}`], extra: { action: { href: "/gw2/database/masteries", label: "Open masteries" } } }); }

  if (snap.unlocked) for (const m of evening(openMaps(snap))) {
    const route = walk(m.open).map((p) => ({ ...p, map: m.name }));
    out.push({ rule: R["insights-on-map"], subject: `map:${m.id}`, facts: { map: m.name, left: route.length, insight: s(route.length, "insight is", "insights are"), region: m.label }, pushes: [`insights:${m.label}`], extra: { stops: route, wiki: wiki("Mastery Insight") } });
  }

  if (snap.mounts) { const all = Object.entries(snap.mounts.all), have = new Set(snap.mounts.have); for (const [slug, name] of all.filter(([k]) => !have.has(k)).slice(0, 2)) out.push({ rule: R["mounts-not-unlocked"], subject: `mount:${slug}`, facts: { mount: name, unlocked: have.size, total: all.length }, pushes: ["mounts"], extra: { wiki: wiki(name), progress: { current: have.size, target: all.length, unit: "mounts unlocked" }, action: { href: `/gw2/mounts/${slug.replace("_", "-")}`, label: `How to get the ${name}` }, rewards: [{ kind: "mount", name }] } }); }

  const g = snap.gear;
  if (g) {
    for (const slot of g.empty) out.push({ rule: R["gear-empty-core-slot"], subject: `empty:${slot}`, facts: { slot, character: g.character }, pushes: ["gear"] });
    g.below.slice(0, 3).forEach((b, i) => out.push({ rule: R["gear-slot-below-ascended"], subject: `gear:${b.slot}`, facts: { ...b, character: g.character, ascended: g.ascended, total: g.total, remaining: g.total - g.ascended - 1 }, pushes: ["gear"], extra: { progress: { current: g.ascended, target: g.total, unit: "slots" }, action: i ? undefined : { href: "/gw2/database", label: "Find it in the database" }, rewards: [{ kind: "ascended", name: b.slot }] } }));
    if (!g.disciplines && g.below[0]) out.push({ rule: R["gear-no-crafting-discipline"], subject: `crafting:${g.character}`, facts: { character: g.character, slot: g.below[0].slot }, pushes: ["crafting"], extra: { ask: true } });
    const short = TIER_4 - g.agony;
    if (short > 0) {
      const facts = { character: g.character, have: g.agony, target: TIER_4, short, fractal_level: g.fractal };
      const blockers = g.below.length ? [`${g.below.length} core slots are below ascended. Infusions only socket into ascended or legendary gear.`] : [];
      const extra = { wiki: wiki("Agony Resistance"), progress: { current: g.agony, target: TIER_4, unit: "Agony Resistance" }, action: { href: "/gw2/fractals/agony-resistance", label: "Agony Resistance guide" } };
      out.push({ rule: R["fractals-agony-for-tier-4"], subject: `agony:${g.character}`, facts, blockers, pushes: [`fractal_tier:${g.character}`], extra });
      if (g.fractal >= 20) out.push({ rule: R["fractals-agony-active-player"], subject: `agony:${g.character}`, facts, blockers, pushes: [`fractal_tier:${g.character}`], extra });
    }
  }
  return out;
}

function score(x: Signal, goal: string | null) {
  let n = x.rule.base;
  for (const [k, w] of Object.entries(x.rule.w ?? {})) { const v = x.facts[k]; if (typeof v === "number") n += w * v; }
  if (goal && x.rule.goals.includes(goal)) n += GOAL_RELEVANCE;
  n *= CERTAINTY[x.rule.conf];
  if (x.blockers?.length) n *= BLOCKED;
  return Math.max(0, Math.min(200, n));
}

/* Rules in, ranked advice out: same subject once, two per goal at most, then taken in turn across domains so no one thing owns the answer */
export function advise(snap: Snapshot, { goal = null, avoid = [], minutes = null }: { goal?: string | null; avoid?: string[]; minutes?: number | null } = {}) {
  const bands = minutes === null ? ["quick", "session", "long"] : minutes <= 30 ? ["quick"] : minutes <= 120 ? ["quick", "session"] : ["quick", "session", "long"];
  const all = produce(snap).filter((x) => !avoid.includes(x.rule.domain) && bands.includes(x.rule.band)).map((x) => ({ x, n: score(x, goal) })).sort((a, b) => b.n - a.n);
  const subjects = new Set<string>(), per: Record<string, number> = {}, kept: typeof all = [];
  for (const c of all) {
    if (subjects.has(c.x.subject)) continue;
    const g = c.x.pushes?.[0] ?? c.x.rule.key;
    if ((per[g] ?? 0) >= 2) continue;
    subjects.add(c.x.subject); per[g] = (per[g] ?? 0) + 1; kept.push(c);
  }
  const by = new Map<string, typeof all>();
  for (const c of [...kept].sort((a, b) => b.n - a.n || a.x.rule.key.localeCompare(b.x.rule.key))) { const d = c.x.rule.domain; by.set(d, [...(by.get(d) ?? []), c]); }
  const ordered: typeof all = [];
  while (by.size) for (const d of [...by.keys()].sort((a, b) => by.get(b)![0].n - by.get(a)![0].n)) { const l = by.get(d)!; ordered.push(l.shift()!); if (!l.length) by.delete(d); }
  const steps = ordered.map(({ x, n }): Step => ({ rule: x.rule.key, subject: x.subject, domain: x.rule.domain, title: fill(x.rule.title, x.facts), body: fill(x.rule.body, x.facts), confidence: x.rule.conf, band: x.rule.band, blockers: x.blockers ?? [], pushes: x.pushes ?? [], goals: x.rule.goals, lo: x.rule.lo, hi: x.rule.hi, score: n, rewards: [], ...x.extra } as Step));
  return { steps, considered: all.length };
}

/* An evening out of advice that already holds. The budget is filled with the low end of each range: an hour with time left over is a good evening, one that needed ninety minutes was not a plan. */
export function plan(steps: Step[], minutes: number | null): Plan {
  let spent = 0; const out: Plan["steps"] = [], extra: Step[] = [];
  for (const c of steps) {
    let step = c, cost: number | null = minutes !== null && c.lo !== null ? c.lo : null;
    if (c.stops) {
      /* Stops share the evening with everything else, so a route never eats the whole budget */
      const room = minutes === null ? 10 : Math.floor(Math.min(minutes - spent, minutes * .4) / STOP_LO), n = Math.min(c.stops.length, room);
      if (n < 1) { extra.push(c); continue; }
      step = { ...c, stops: c.stops.slice(0, n), title: `Collect ${n} mastery ${s(n, "insight")} in ${c.stops[0].map}`, lo: n * STOP_LO, hi: n * STOP_HI, rewards: [{ kind: "mastery_point", amount: n }] };
      cost = minutes === null ? null : n * STOP_LO;
    }
    if (out.length >= MOST_STEPS || (cost !== null && minutes !== null && spent + cost > minutes)) { extra.push(c); continue; }
    out.push({ ...step, start: cost === null ? null : spent, cost });
    if (cost !== null) spent += cost;
  }
  const sums: Record<string, number> = {}, named: Record<string, string[]> = {};
  for (const st of out) for (const r of st.rewards) { if (r.amount !== undefined) sums[r.kind] = (sums[r.kind] ?? 0) + r.amount; else if (r.name) (named[r.kind] ??= []).push(r.name); }
  return { minutes, steps: out, extra: extra.slice(0, 4), spent, free: minutes === null ? null : Math.max(0, minutes - spent), rewards: [...Object.entries(sums).map(([kind, amount]) => ({ kind, amount })), ...Object.entries(named).map(([kind, names]) => ({ kind, names: [...new Set(names)] }))] };
}

export function priorities(snap: Snapshot) {
  const out: { key: string; label: string; current: number; target: number; note?: string }[] = [], g = snap.gear;
  if (g && g.agony < TIER_4) out.push({ key: "agony", label: "Agony Resistance for Tier 4", current: g.agony, target: TIER_4 });
  if (g && g.ascended < g.total) out.push({ key: "ascended", label: "Ascended core slots", current: g.ascended, target: g.total });
  for (const r of snap.regions) {
    if (unspent(r) < 2) continue;
    const ts = snap.tracks.filter((t) => t.region === r.region), total = ts.reduce((n, t) => n + t.costs.reduce((a, b) => a + b, 0), 0);
    if (total) out.push({ key: `mastery:${r.region}`, label: `${r.region} masteries`, current: ts.reduce((n, t) => n + t.costs.slice(0, t.paid).reduce((a, b) => a + b, 0), 0), target: total, note: `${unspent(r)} unspent` });
  }
  if (snap.weekly?.target) out.push({ key: "vault_weekly", label: "Wizard's Vault, this week", current: snap.weekly.current, target: snap.weekly.target });
  return out.slice(0, 5);
}

export const REWARD: Record<string, { one: (r: Reward) => string; total: string }> = {
  acclaim: { one: (r) => `+${r.amount} acclaim`, total: "Astral Acclaim" },
  ap: { one: (r) => `+${r.amount} AP`, total: "Achievement points" },
  mastery_point: { one: (r) => `+${r.amount} mastery ${r.amount === 1 ? "point" : "points"}`, total: "Mastery points" },
  mastery_tier: { one: (r) => r.name ?? "Mastery tier", total: "Mastery tiers" },
  ascended: { one: (r) => `Ascended ${r.name ?? "slot"}`, total: "Ascended slots" },
  mount: { one: (r) => r.name ?? "Mount", total: "Mounts" },
};
