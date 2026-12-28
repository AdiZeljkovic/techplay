import { DisplayAd } from "@/components/ads/AdSense";

/* At most two units a page, and only where the page has something of its own to show: never on the index pages, the sign-in and
   connect screens, or beside a control. A page draws both under the same condition. */
export const TopAd = () => <aside className="wrap ad tyr__ad" aria-label="Advertisement"><DisplayAd minHeight={100} /></aside>;
export const RailAd = () => <aside className="ad tyr__gap" aria-label="Advertisement"><DisplayAd minHeight={250} /></aside>;