import { cache } from "react";
import { MAILS, NEWSROOM, PHONE, PUBLISHER, SINCE } from "@/app/_company/copy";
import { api, ORIGIN, STORAGE } from "./api";

/* What the owner sets in the admin under Settings (app/Filament/Pages/Settings.php), in the shape the pages print it. Saving there
   purges the tag `settings`, so a change reaches every page. `own` is a value the site cannot do without: an empty field keeps
   the built-in one. `may` can be emptied, and then the page leaves it out. */
const DISCORD = "https://discord.gg/wPQG9gUMXH";
const LINE = "Gaming news, scored reviews, release dates, and one library for everything you play.";
const place = (a: { city: string; region: string; postal: string }) => [a.city, [a.region, a.postal].filter(Boolean).join(" ")].filter(Boolean).join(", ");
const land = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase()) ?? code; } catch { return code; } };

export const getSite = cache(async () => {
  const s = (await api<Record<string, string | null>>("/settings", 3600)) ?? {};
  const own = (k: string, d: string) => String(s[k] ?? "").trim() || d, may = (k: string, d = "") => (s[k] === undefined ? d : String(s[k] ?? "").trim());
  const phone = may("phone", PHONE), newsroom = own("newsroom", NEWSROOM), street = own("seo_address_street", PUBLISHER.street), country = own("seo_address_country", PUBLISHER.country);
  const town = place({ city: own("seo_address_city", PUBLISHER.city), region: may("seo_address_region", PUBLISHER.region), postal: may("seo_address_postal", PUBLISHER.postal) });
  return {
    name: own("site_name", "TechPlay"), line: own("footer_text", LINE), since: own("seo_organization_founding_year", SINCE),
    mail: { editorial: own("email_editorial", MAILS.editorial), marketing: own("email_marketing", MAILS.marketing), support: own("email_support", MAILS.support), privacy: own("email_privacy", MAILS.privacy) },
    phone, tel: `tel:${phone.replace(/[^\d+]/g, "")}`, newsroom, city: newsroom.split(",")[0],
    company: own("seo_organization_legal_name", PUBLISHER.name), street, town, land: land(country), address: `${street}, ${town}, ${land(country)}`,
    visits: Number(may("advertise_visits", "200000")) || 0, discord: own("discord_url", DISCORD),
    logo: s.seo_organization_logo ? STORAGE + s.seo_organization_logo : `${ORIGIN}/icon-512.png`,
    /* as stored: the networks by their keys, and what only the page's head uses */
    raw: s,
  };
});
export type Site = Awaited<ReturnType<typeof getSite>>;

/* A sentence with {company}, {city} or {since} in it */
export const fill = (text: string, s: Site) => text.replaceAll("{company}", s.company).replaceAll("{city}", s.city).replaceAll("{since}", s.since);

/* The legal documents are written with the built-in names (legal/docs.json); here they get the ones set today */
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const WRITTEN = `${PUBLISHER.name}, ${PUBLISHER.street}, ${place(PUBLISHER)}, ${land(PUBLISHER.country)}`;
const BOXES = Object.entries(MAILS) as [keyof typeof MAILS, string][];
const PRINTED = new RegExp([WRITTEN, PUBLISHER.name, ...BOXES.map(([, m]) => m)].map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
export const legal = (html: string, s: Site) => html.replace(PRINTED, (x) => esc(
  x === WRITTEN ? `${s.company}, ${s.address}` : x === PUBLISHER.name ? s.company : s.mail[BOXES.find(([, m]) => m === x)![0]],
));
