import { ORIGIN } from "@/lib/api";
import type { PublicGuide } from "./types";

/* Only types that describe what the page is. A recipe is a reference page about an item, not a Product: there is no price in money
   and no seller. So breadcrumbs everywhere, Article for the guides and WebApplication for the tool. */
const GAME = { "@type": "VideoGame", name: "Guild Wars 2", url: "https://www.guildwars2.com" }, US = { "@type": "Organization", name: "TechPlay", url: ORIGIN };

export const crumbs = (...trail: [string, string][]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [["Home", ""], ...trail].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${ORIGIN}${path}` })),
});

export const guideArticle = (g: PublicGuide) => ({
  "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.seo.description ?? g.standfirst ?? undefined, url: `${ORIGIN}${g.path}`,
  image: g.hero_image ?? undefined, dateModified: g.updated_at ?? undefined, about: GAME, isAccessibleForFree: true, author: US, publisher: US,
});

export const application = {
  "@context": "https://schema.org", "@type": "WebApplication", name: "Guild Wars 2 Progression Advisor", applicationCategory: "GameApplication", operatingSystem: "Web Browser", url: `${ORIGIN}/gw2`, about: GAME,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: US,
  featureList: ["Reads your own Guild Wars 2 account through an API key", "Recommends what to do next, with how sure it is", "Plans crafting against what is already in your bank", "Tracks raids, world bosses and dungeons since you connected", "Links every item and achievement to the official wiki"],
};