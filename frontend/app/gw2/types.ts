/* What the Guild Wars 2 endpoints answer, as Gw2Controller and Gw2PublicController build it. A null means "not read" or "nobody can tell", never "none": a page says so in words. */

/* Certainty a recommendation carries. */
export type Confidence = "confirmed" | "high" | "medium" | "needs_confirmation";

/* What the player is being asked to spend. */
export type Effort = "quick" | "session" | "long" | null;

/* Where something lives on the official GW2 Wiki, built by the backend from our own catalogue. */
export interface Gw2WikiLink {
  url: string;
  chat_link: string | null;
}

export interface Recommendation {
  key: string;
  domain: string;
  title: string;
  body: string;
  subject: string;
  confidence: Confidence;
  effort: Effort;
  /* What stands in the way, in the order it must be cleared. */
  blockers: string[];
  score: number;
  /* Our own estimate, null where nobody has judged it. */
  minutes_low?: number | null;
  minutes_high?: number | null;
  /* Structured extras, absent on most cards. */
  details?: {
    /* The thing the card is about, pictured. */
    icon?: string;
    /* Named alongside the icon where the subject is an item. */
    item?: string;
    /* A mastery track's scene render. */
    background?: string;
    steps_total?: number;
    /* Only what is left. */
    steps_remaining?: { index: number; text: string | null }[];
    /* The wiki page for what the card is about. */
    wiki?: Gw2WikiLink;
    /* How far along the card's subject is, counted off the account */
    progress?: { current: number; target: number; unit: string | null };
    /* The page of ours that answers the card, for the button at its foot. */
    action?: { href: string; label: string };
    /* What doing it pays, as the producer knows it — never gold, which nothing knows. */
    rewards?: Gw2Reward[];
  };
}

/* One thing a step pays. */
export interface Gw2Reward {
  kind: "acclaim" | "ap" | "mastery_point" | "mastery_tier" | "ascended" | "mount" | string;
  amount?: number;
  name?: string;
  region?: string;
}

export interface MasteryRegion {
  region: string;
  earned: number;
  spent: number;
  unspent: number;
  /* Summed from the catalogue's per-tier point costs, not chosen. */
  points_spent?: number;
  points_total?: number;
  percent?: number;
  tracks_finished?: number;
  /* A count. */
  track_count?: number;
  affordable?: {
    id: number;
    name: string;
    tier: string | null;
    buying_tier: number;
    tiers: number;
    cost: number | null;
    points_remaining: number;
  }[];
}

export interface VaultObjective {
  id: number;
  title: string;
  period: "daily" | "weekly";
  track: string;
  acclaim: number;
  current: number;
  target: number;
}

export interface NearlyDone {
  id: number;
  name: string | null;
  requirement: string | null;
  current: number;
  max: number;
  remaining: number;
  /* Whether a person has checked this row. */
  reviewed: boolean;
  effort: string | null;
  /* The achievement's own picture, or its category's. */
  icon: string | null;
  /* The game's own wording for what is left, where it gave any. */
  steps_remaining: string[];
  wiki?: Gw2WikiLink | null;
  /* Achievement points that finishing pays. */
  points?: number | null;
  /* The region a mastery point lands in, in the account's spelling, when the achievement pays one. */
  mastery_region?: string | null;
}

export interface MasteryTrackView {
  id: number;
  name: string;
  requirement: string | null;
  tiers_paid: number;
  tiers: number;
  tier_costs: number[];
  tier_names: string[];
  /* One icon per tier, from the game. */
  tier_icons: string[];
  /* A scene render for the track. */
  background: string | null;
  wiki?: Gw2WikiLink | null;
  next_tier: string | null;
  next_cost: number | null;
  points_spent: number;
  points_total: number;
  points_remaining: number;
  finished: boolean;
  /* Nothing paid for. */
  untouched: boolean;
  /* Whether this region's spare points reach the next tier. */
  affordable: boolean;
}

/* One map of a region, for the zone map on the masteries page */
export interface InsightZone {
  id: number;
  name: string;
  slug: string;
  continent_rect: [[number, number], [number, number]] | null;
  total: number;
  collected: number | null;
  insights: { id: number; coord: [number, number] | null; collected: boolean | null }[];
}

/* Where a region's next mastery point is */
export type PointToGet =
  | {
      kind: "insight";
      id: number;
      map_id: number;
      map: string;
      map_slug: string;
      coord: [number, number] | null;
      waypoint: string | null;
      chat_link: string | null;
      distance: number | null;
      reach: "close" | "walk" | "far" | null;
    }
  | {
      kind: "achievement";
      id: number;
      name: string | null;
      icon: string | null;
      current: number;
      max: number;
      remaining: number;
      points: number | null;
      next_step: string | null;
      wiki?: Gw2WikiLink | null;
    };

export interface MasteryRegionView extends MasteryRegion {
  points_spent: number;
  points_total: number;
  percent: number;
  tracks: MasteryTrackView[];
  /* More points that would buy everything here. */
  points_needed: number;
  points_to_get: PointToGet[];
  zones: InsightZone[];
}

export interface Gw2Masteries {
  regions: MasteryRegionView[];
  unspent_total: number;
  /* False when the read had no unlocked insight list, so none can be called missing. */
  insights_known: boolean;
  /* The achievements closest to done, with what finishing pays. */
  easy_wins: NearlyDone[];
  /* Tracks the catalogue holds that no account region claims. */
  unpaired: {
    id: number;
    name: string;
    catalogue_region: string | null;
    tiers: number;
    points_total: number;
    wiki?: Gw2WikiLink | null;
  }[];
  observed_at: string | null;
}

export interface Gw2ItemSummary {
  id: number;
  name: string;
  rarity: string | null;
  type: string | null;
  level: number;
  icon: string | null;
}

export interface PlanLine {
  item_id: number;
  /* A wallet currency in a Mystic Forge recipe; `item_id` is 0 then. */
  currency_id?: number | null;
  name: string | null;
  rarity: string | null;
  icon: string | null;
  wiki?: Gw2WikiLink;
  needed: number;
  owned: number;
  missing: number;
}

export interface PlanNode extends PlanLine {
  craftable: boolean;
  disciplines: string[];
  min_rating: number;
  recipe_was_chosen: boolean;
  /* Taught by a recipe sheet */
  recipe_learned?: boolean | null;
  /* Made in the Mystic Forge from a sourced recipe. */
  forge?: {
    source_url: string | null;
    source_label: string | null;
    /* The date the source vouches for — a dataset's, or an editor's check. */
    checked_at: string | null;
    /* The forge is random for this one; `attempts` is the average needed. */
    random: boolean;
    attempts: number;
    /* Other recipes for the same item; the planned one uses what the account holds most of. */
    other_recipes?: number;
  } | null;
  depth: number;
  children: PlanNode[];
}

export interface Gw2Plan {
  target: Gw2ItemSummary & { item_id: number; quantity: number; wiki?: Gw2WikiLink };
  craftable: boolean;
  already_have: number;
  tree: PlanNode;
  /* The part worth acting on — leaves only. */
  shopping_list: PlanLine[];
  disciplines_used: string[];
  /* Whether anybody on the account can make it, and at what rating. */
  requires: { disciplines: string[]; min_rating: number; have_it: boolean } | null;
  /* Recipes taught by a sheet that the plan needs and the account has not learned. */
  recipes_to_learn?: {
    recipe_id: number;
    item_id: number;
    name: string | null;
    icon: string | null;
    disciplines: string[];
    wiki?: Gw2WikiLink;
  }[] | null;
  /* Two buckets that must not be added together. */
  prices: {
    /* Copper. */
    buy_now: number;
    /* Copper. */
    bid_and_wait: number;
    tradable: {
      item_id: number;
      name: string | null;
      missing: number;
      sell_unit: number | null;
      buy_unit: number | null;
      sell_quantity: number;
    }[];
    not_tradable: { item_id: number; name: string | null; missing: number; wiki?: Gw2WikiLink }[];
    /* Wallet currencies a forge recipe still needs. */
    currencies?: { currency_id: number; name: string | null; missing: number }[];
    observed_at: string | null;
  } | null;
  observed_at: string | null;
}

/* A worn piece, or the crafted one that replaces it. */
export interface Gw2SetItem {
  item_id: number;
  name: string;
  icon: string | null;
  rarity?: string;
  wiki?: Gw2WikiLink;
}

export interface Gw2SetPiece {
  slot: string;
  /* `owned` is a replacement already on the account — equip it, do not craft it. */
  state: "done" | "craft" | "owned" | "choose" | "unavailable";
  worn: Gw2SetItem | null;
  target: Gw2SetItem | null;
}

/* One step of the way there, built from the plan rather than written in advance. */
export interface Gw2SetStep {
  key: string;
  title: string;
  body: string;
  state: "done" | "todo";
  progress?: { current: number; target: number } | null;
  /* Copper. */
  cost?: { buy_now: number; bid_and_wait: number };
  items?: { name: string | null; missing?: number; done_today?: boolean | null; wiki?: Gw2WikiLink | null }[];
}

/* One character's ascended armour — mockup 2. */
export interface Gw2Ascended {
  character: { name: string; profession: string | null; level: number };
  characters: { name: string; profession: string | null; level: number; armour_done: number }[];
  weight: "Heavy" | "Medium" | "Light" | null;
  weight_known: boolean;
  stats: string | null;
  stats_worn: string | null;
  stat_options: string[];
  done: number;
  total: number;
  core: { done: number; total: number };
  pieces: Gw2SetPiece[];
  others: { slot: string; state: "done" | "below" | "empty"; worn: Gw2SetItem | null }[];
  /* Every leaf the pieces still to make draw on, covered ones included. */
  materials: PlanLine[];
  prices: Gw2Plan["prices"];
  crafting: {
    disciplines: string[];
    min_rating: number;
    crafters: { character: string; discipline: string; rating: number; active: boolean }[];
    ready: boolean;
  } | null;
  recipes_to_learn?: Gw2Plan["recipes_to_learn"];
  /* Crafts the game allows once a day. */
  time_gated: {
    items: { id: string; item_id: number; name: string; missing: number; crafted_today: boolean | null }[];
    days: number;
  } | null;
  path: Gw2SetStep[];
  progress: {
    weeks: { starts_at: string; pieces: number }[];
    this_week: number;
    events: {
      slot: string | null;
      item_id: number | null;
      name: string | null;
      icon: string | null;
      rarity: string | null;
      occurred_at: string;
    }[];
  };
  /* Only while the guide is published. */
  guide: { href: string; title: string; standfirst: string | null } | null;
  related: {
    slug: string;
    title: string;
    label: string;
    current: number | null;
    target: number | null;
    domain: string;
    href: string;
  }[];
  pinned: boolean;
  observed_at: string | null;
}

export interface SessionStep {
  key: string;
  subject: string;
  domain: string;
  title: string;
  body: string;
  confidence: Confidence;
  effort: Effort;
  blockers: string[];
  /* An editorial estimate, never a measurement — the game reports the duration of nothing. */
  minutes_low: number | null;
  minutes_high: number | null;
  wiki?: Gw2WikiLink | null;
  /* Minutes from the start of the session, or null when there is no estimate. */
  starts_at: number | null;
  costs: number | null;
  /* The card's picture and scene, carried into the plan so a step looks like the card it came from. */
  icon?: string | null;
  background?: string | null;
  rewards?: Gw2Reward[];
}

export interface Priority {
  key: string;
  label: string;
  current: number;
  target: number;
  unit: string;
  note?: string;
}

export interface ScheduledEvent {
  name: string;
  slug: string;
  kind: string;
  region: string | null;
  /* The waypoint's name. */
  waypoint: string | null;
  /* Its chat code, to paste in game. */
  waypoint_chat_link?: string | null;
  rewards: string | null;
  minutes_away: number;
  live_now: boolean;
  /* From this account's own read */
  killed_today?: boolean | null;
}

export interface Gw2Tonight {
  plan: {
    minutes: number | null;
    steps: SessionStep[];
    /* The same recommendations, below the line the budget drew. */
    if_you_have_longer: SessionStep[];
    /* What the planned steps pay, summed */
    rewards?: { kind: string; amount?: number; names?: string[] }[];
    accounted_for: number;
    /* How much of the stated time the estimates do not cover. */
    unaccounted: number | null;
    estimates_are_ours: true;
  };
  priorities: Priority[];
  /* Empty until somebody enters and verifies the times. */
  events: ScheduledEvent[];
  /* Moved here from the dashboard in the redesign of 28 October 2026 — what resets tonight, on the page about tonight. */
  vault?: Gw2Dashboard["cards"]["vault"];
  season?: Gw2VaultSeason | null;
  today?: Gw2Today;
  /* Ticked off by hand since the daily reset. */
  done_tonight?: string[];
  observed_at: string | null;
}

export interface RaidWing {
  raid: string;
  wing: string;
  wiki?: Gw2WikiLink | null;
  encounters: {
    id: string;
    name: string;
    type: string;
    cleared_this_week: boolean;
    ever_cleared: boolean;
    wiki?: Gw2WikiLink | null;
  }[];
  bosses: number;
  cleared_this_week: number;
  /* Since the day the account connected, never before — the API keeps no history. */
  ever_cleared: number;
}

export interface Gw2Content {
  raids: { wings: RaidWing[]; cleared_this_week: number; bosses_total: number };
  world_bosses: {
    bosses: { id: string; name: string; killed_today: boolean; ever_killed: boolean; wiki?: Gw2WikiLink | null }[];
    killed_today: number;
    total: number;
  };
  dungeons: {
    dungeons: {
      id: string;
      name: string;
      wiki?: Gw2WikiLink | null;
      paths: { id: string; name: string; type: string; run_today: boolean }[];
      run_today: number;
    }[];
    paths_today: number;
  };
  /* Where the "ever" column starts. */
  tracked_since: string | null;
  observed_at: string | null;
}

/* The public reference — read on the server, with no token. */
export interface PublicMaterial {
  item_id: number;
  /* A wallet currency in a Mystic Forge recipe; not an item, so no page of its own. */
  currency_id?: number | null;
  name: string | null;
  slug: string | null;
  rarity: string | null;
  icon: string | null;
  wiki?: Gw2WikiLink | null;
  needed: number;
}

export interface PublicRecipe {
  item: Gw2ItemSummary & { item_id?: number; slug: string; wiki?: Gw2WikiLink };
  craftable: boolean;
  /* Whether Google should be told about this page. */
  indexable: boolean;
  requires: { disciplines: string[]; min_rating: number } | null;
  /* Made in the Mystic Forge from a checked recipe, with where the recipe came from. */
  forge?: PlanNode["forge"];
  /* Trading post prices, read nightly and dated. */
  prices?: {
    item: { sell_unit: number | null; buy_unit: number | null } | null;
    materials: {
      buy_now: number;
      bid_and_wait: number;
      per_item: Record<string, { sell_unit: number | null; buy_unit: number | null }>;
      not_tradable: number;
    } | null;
    observed_at: string | null;
    stale: boolean;
  } | null;
  tree: PlanNode;
  materials: PublicMaterial[];
  /* What this goes into. */
  used_in: { id: number; name: string; slug: string; rarity: string | null; icon: string | null; wiki?: Gw2WikiLink }[];
}

export interface PublicMasteryRegion {
  region: string;
  catalogue_region: string;
  /* False for the one catalogue region the account endpoint does not name. */
  paired: boolean;
  points_total: number;
  tracks: {
    id: number;
    name: string;
    slug: string;
    requirement: string | null;
    wiki?: Gw2WikiLink | null;
    tiers: number;
    points_total: number;
    levels: { name: string; description: string | null; point_cost: number; icon: string | null }[];
  }[];
}

export interface Gw2VaultSeason {
  title: string | null;
  starts_at: string | null;
  ends_at: string;
  days_left: number;
  /* Astral Acclaim in the wallet. */
  acclaim: number;
  /* Null when the account's vault purchases have never been read. */
  still_to_buy: {
    listings: {
      id: number;
      item_id: number;
      name: string | null;
      icon: string | null;
      rarity: string | null;
      count: number;
      type: "Featured" | "Normal" | "Legacy" | string | null;
      cost: number;
      /* Purchases left before the listing's limit. */
      left: number;
      affordable: boolean;
      wiki?: Gw2WikiLink | null;
    }[];
    cost_of_everything: number;
  } | null;
  /* Sourced statements about what happens at season end. */
  notes?: { text: string; source: string }[];
}

export interface Gw2DailyList {
  done: number;
  total: number;
  items: { id: string; name: string; done: boolean }[];
}

export interface Gw2Today {
  daily_reset_at: string;
  weekly_reset_at: string;
  daily: {
    world_bosses: { done: number; total: number };
    /* Null when the account has never been read for chests — not the same as none taken. */
    heros_choice_chests: Gw2DailyList | null;
    time_gated_crafts: Gw2DailyList | null;
    dungeon_paths: number;
  };
  weekly: { raid_encounters: number };
  /* Where the game's own lists are known to be short. */
  notes: { text: string; source: string }[];
}

export interface Gw2Dashboard {
  account: {
    name: string;
    fractal_level: number | null;
    daily_ap: number | null;
    wvw_rank: number | null;
    characters: number;
    expansions: string[];
    observed_at: string | null;
    last_full_sync_at: string | null;
    /* The character every card is about — the player's choice when they made one, our ranking when they did not. */
    featured_character: {
      name: string;
      profession: string | null;
      race: string | null;
      level: number;
    } | null;
  };
  cards: {
    masteries: {
      unspent_total: number;
      regions: MasteryRegion[];
      tracks_started: number;
      tracks_finished: number;
      tracks_total: number;
    };
    /* `null` when no character has been read yet. */
    gear: {
      character: string;
      ascended_core: number;
      core_slots: number;
      below_ascended: string[];
      empty: string[];
      ascended_weapons: number;
      weapon_slots: number;
      slots: Record<string, string>;
      /* The piece actually worn in each core slot. */
      items: Record<string, { id?: number; name: string; icon: string | null; rarity: string; wiki?: Gw2WikiLink }>;
      crafting: string[];
    } | null;
    fractals: {
      personal_level: number | null;
      agony_resistance: number;
      tier_4_target: number;
      shortfall: number;
      /* Always false, and the flag exists to say so out loud */
      tiers_modelled: boolean;
    } | null;
    achievements: {
      nearly_done: number;
      one_step_away: number;
      daily_ap: number | null;
      closest: NearlyDone[];
    };
    /* `null` means the key has no `progression` permission, which is not the same as an empty vault. */
    vault: {
      daily: { progress: number; target: number; claimed: boolean };
      weekly: { progress: number; target: number; claimed: boolean };
      unclaimed_acclaim: number;
      open: VaultObjective[];
    } | null;
    /* The Wizard's Vault season and what is left on its shelf. */
    season?: Gw2VaultSeason | null;
    /* What resets today and this week, and when. */
    today?: Gw2Today;
  };
  advice: {
    headline: Recommendation[];
    alternatives: Recommendation[];
    /* How many candidates the engine weighed. */
    considered: number;
  };
  since_last_sync: {
    events: { type: string; id: number | null; name: string | null; occurred_at: string }[];
    /* When we started watching. */
    tracked_since: string | null;
  };
  /* Goals the player pinned, newest first. */
  pins: Gw2Pin[];
  /* The goal this answer was weighted for */
  goal_in_use: string | null;
  open_questions: Gw2OpenQuestion[];
  /* Every character on the account, for choosing which one the advice is about. */
  characters: Gw2CharacterOption[];
  /* The player's own choice, or null while our ranking picks. */
  featured_character: string | null;
  connection: Gw2Connection;
}

export interface Gw2Pin {
  slug: string;
  title: string;
  summary: string | null;
  domain: string | null;
  character_name: string | null;
  priority: number;
  pinned_at: string | null;
}

export interface Gw2CharacterOption {
  name: string;
  profession: string | null;
  level: number;
  ascended_core: number;
}

export interface Gw2OpenQuestion {
  subject: string;
  question: string;
  why: string;
  answer: "yes" | "no" | "unsure" | null;
  answered_at: string | null;
}

export interface Gw2StoryRow {
  id: number;
  name: string;
  timeline: string | null;
  level: number | null;
  /* Set where the chapter belongs to some races only, so nobody reads it as skipped. */
  races: string[];
  steps_seen: number;
  steps_total: number;
}

export interface Gw2StorySeason {
  name: string;
  order: number;
  stories: Gw2StoryRow[];
  steps_seen: number;
  /* Null where the season branches. */
  steps_total: number | null;
  branches: boolean;
}

export interface Gw2Story {
  character: string;
  race?: string | null;
  /* False when nothing was read for this character — unknown, not "nothing done". */
  known: boolean;
  steps_seen?: number;
  seasons: Gw2StorySeason[];
  note: string;
  characters: { name: string; race: string | null; profession: string | null; level: number }[];
}

export interface Gw2Connection {
  connected: true;
  account_name: string | null;
  key_name: string | null;
  /* `subtoken` */
  token_kind?: "subtoken" | "key";
  token_expires_at?: string | null;
  permissions: string[];
  /* Permission name → the feature that goes dark without it. */
  missing_features: Record<string, string>;
  sync_status: string | null;
  sync_error: string | null;
  last_synced_at: string | null;
  last_full_sync_at: string | null;
  world: number | null;
  fractal_level: number | null;
  access: string[];
  characters: number;
  /* The player's own choice, or null while our ranking picks. */
  featured_character?: string | null;
}

/* What the player asked for. */
export interface Gw2GoalOption {
  slug: string;
  title: string;
  summary: string | null;
  domain: string | null;
  icon: string | null;
}

export interface Gw2Intent {
  minutes?: number | null;
  goal?: string | null;
  avoid?: string[];
}

export interface Gw2TitleWithinReach {
  title_id: number;
  title: string | null;
  achievement_id: number;
  achievement: string | null;
  current: number;
  max: number;
  wiki?: Gw2WikiLink | null;
}

/* One of the game's achievement groups — General, Fractals of the Mists — with its categories. */
export interface Gw2AchievementGroup {
  id: string;
  name: string | null;
  description: string | null;
  /* Historical */
  retired: boolean;
  done: number;
  total: number | null;
  points: number;
  icon: string | null;
  categories: { id: number; name: string | null; icon: string | null; done: number; total: number | null; points: number }[];
}

export interface Gw2Achievements {
  points: {
    /* Summed */
    total: number;
    from_achievements: number;
    daily: number | null;
    monthly: number | null;
    /* Repeats whose cap the catalogue does not hold yet — counted once. */
    repeats_uncapped: number;
  };
  done: number;
  groups: Gw2AchievementGroup[];
  closest: NearlyDone[];
  nearly_done: number;
  recent: {
    weeks: { starts_at: string; count: number }[];
    this_week: number;
    events: { id: number; name: string; icon: string | null; points: number; wiki?: Gw2WikiLink | null; occurred_at: string }[];
  };
  /* Null until titles have been read — a full read, with the unlocks permission. */
  titles: Gw2TitleWithinReach[] | null;
  guides: { href: string; title: string; standfirst: string | null }[];
  observed_at: string | null;
}

export interface Gw2FractalCharacter {
  name: string;
  profession: string | null;
  level: number;
  agony_resistance: number;
  shortfall: number;
  ascended_core: number;
  core_slots: number;
}

/* One day's fractals, as the game's daily list names them. */
export interface Gw2FractalDay {
  fractals: { name: string; tiers: number[] }[];
  recommended: number[];
  /* Names that did not fit the pattern, shown as they are. */
  other: string[];
}

export interface Gw2Fractals {
  personal_level: number | null;
  tier: number | null;
  character: Gw2FractalCharacter | null;
  characters: Gw2FractalCharacter[];
  agony_target: number;
  attunement: {
    name: string;
    region: string | null;
    paid: number;
    total: number;
    unspent: number | null;
    tiers: { name: string | null; icon: string | null; cost: number; paid: boolean; description: string | null }[];
    wiki?: Gw2WikiLink | null;
  } | null;
  /* Null when the key cannot see the wallet. */
  wallet: { id: number; name: string; icon: string | null; amount: number; wiki?: Gw2WikiLink | null }[] | null;
  /* Null when no current list has been read. */
  today: {
    date: string;
    today: Gw2FractalDay;
    tomorrow: Gw2FractalDay | null;
    resets_at: string;
    read_at: string | null;
  } | null;
  achievements: Gw2AchievementGroup | null;
  closest: NearlyDone[];
  guides: { href: string; title: string; standfirst: string | null }[];
  observed_at: string | null;
}

export interface Gw2Source {
  url: string;
  label: string | null;
}

export interface Gw2OwnedProduct {
  key: string;
  name: string;
  kind: "base" | "expansion" | "living_world" | string;
  /* null */
  owned: boolean | null;
  how: "free" | "access" | "included" | "unknown" | null;
  /* The products it came with, when `how` is `included`. */
  with: string[];
  is_free: boolean;
  grants: string | null;
  grants_source: Gw2Source | null;
  note: string | null;
  source: Gw2Source | null;
}

export interface Gw2AccountOverview {
  ownership: Gw2OwnedProduct[];
  /* Null when the armory was never read — a key without `unlocks`. */
  legendary_armory: {
    owned: {
      item_id: number;
      name: string | null;
      icon: string | null;
      type: string | null;
      count: number;
      max_count: number | null;
      room: number | null;
      wiki?: Gw2WikiLink;
    }[];
    in_catalogue: number;
    owned_count: number;
  } | null;
  collections: {
    counts: Record<"skins" | "minis" | "outfits" | "titles", { have: number; total: number }>;
    cheapest: Record<
      "minis" | "outfits" | "skins",
      {
        piece_id: number;
        item_id: number;
        name: string | null;
        icon: string | null;
        item_name: string | null;
        item_icon: string | null;
        sell_unit: number;
        wiki?: Gw2WikiLink;
      }[]
    >;
    closest_titles: {
      title_id: number;
      title: string | null;
      achievement_id: number;
      achievement: string | null;
      current: number;
      max: number;
      wiki?: Gw2WikiLink | null;
    }[];
    prices_observed_at: string | null;
  } | null;
  trading_post: {
    waiting: {
      coins: number;
      items: { item_id: number; name: string | null; icon: string | null; count: number; wiki?: Gw2WikiLink }[];
    };
    buys: Gw2Order[];
    sells: Gw2Order[];
    in_buy_orders: number;
    listed_for: number;
    observed_at: string | null;
  } | null;
  /* What changed between our reads — moved here from the dashboard in the redesign. */
  history?: Gw2Dashboard["since_last_sync"];
}

export interface Gw2Order {
  item_id: number;
  name: string | null;
  icon: string | null;
  rarity: string | null;
  price: number;
  quantity: number;
  created: string | null;
  wiki?: Gw2WikiLink;
}

export interface Gw2Change {
  date: string;
  title: string;
  summary: string;
  applies_to: string;
  applies_to_name: string | null;
  category: string;
  source: Gw2Source;
  /* true */
  yours: boolean | null;
}

export interface Gw2Legendaries {
  legendaries: {
    item_id: number;
    name: string | null;
    type: string | null;
    subtype: string | null;
    icon: string | null;
    max_count: number;
    held: number | null;
    /* `recipe` */
    plannable: "recipe" | "forge" | null;
    wiki?: Gw2WikiLink;
  }[];
  forge_recipes_checked: number;
  /* Where the forge recipes come from, largest first — credited on the page. */
  forge_sources?: {
    label: string | null;
    url: string | null;
    recipes: number;
    as_of: string | null;
    /* What the source does not cover, said once beside its credit. */
    note: string | null;
  }[];
  armory_known: boolean;
  today?: { id: string; item_id: number; name: string | null; missing: number; crafted_today: boolean | null }[];
}

export interface CraftablePage {
  items: { id: number; name: string; slug: string; rarity: string | null; type: string | null; icon: string | null }[];
  page: number;
  pages: number;
  total: number;
}

export interface GuideSource {
  label: string;
  kind: string;
  kind_label: string;
  /* Null for something measured or decided here — there is nothing to open. */
  url: string | null;
  /* Null means nobody has checked it, and the page says so. */
  checked_at: string | null;
}

export interface GuideLink {
  id: number;
  name: string;
  requirement: string | null;
  done: boolean;
  /* Null where the account has no record of it. */
  current: number | null;
  max: number | null;
  steps_remaining: { index: number; text: string | null }[];
}

export interface PublicGuide {
  family: string;
  slug: string;
  path: string;
  title: string;
  standfirst: string | null;
  body: string | null;
  hero_image: string | null;
  next_steps: Record<string, string>;
  /* What the reader's own account adds, named rather than resolved. */
  personalise_as: string | null;
  /* The achievements the guide walks through, as they stand before anybody has started. */
  chain?: GuideLink[];
  seo: { title: string; description: string | null; keywords: string[] };
  /* The wiki page for the one thing the guide is about. */
  wiki: Gw2WikiLink | null;
  /* What the guide is based on, checked or not — shown as recorded. */
  sources?: GuideSource[];
  reviewed_at: string | null;
  updated_at: string | null;
}

export interface PublicGuideSummary {
  family: string;
  slug: string;
  title: string;
  standfirst: string | null;
  /* A free-text field in the admin; may be empty, absolute, or a site path. */
  hero_image: string | null;
  /* The mount's own icon; null for every other family. */
  icon?: string | null;
  path: string;
  updated_at: string | null;
}

export interface InsightRegion {
  region: string;
  label: string;
  total: number;
  /* Null on the public page — nobody's account. */
  collected: number | null;
  maps: { id: number; name: string; slug: string; continent_rect: [[number, number], [number, number]] | null; total: number; collected: number | null }[];
}

export interface InsightMap {
  id: number;
  name: string;
  slug: string;
  region: string;
  min_level: number | null;
  max_level: number | null;
  /* [[x1, y1], [x2, y2]] in continent units — the frame the coordinates sit in. */
  continent_rect: [[number, number], [number, number]] | null;
  insights: {
    id: number;
    region: string | null;
    coord: [number, number] | null;
    collected: boolean | null;
    nearest_waypoint: { name: string | null; chat_link: string | null; distance: number } | null;
  }[];
  insights_total: number;
  insights_collected: number | null;
  hero_challenges: number;
  waypoints: { name: string | null; coord: [number, number] | null; chat_link: string | null }[];
}
