import { DisplayAd } from "@/components/ads/AdSense";

/**
 * The tool's one advertising slot: a display unit at the foot of a page's
 * right-hand column.
 *
 * One per page, never more, and only where the page has something of its own
 * to show. Units on thin, templated pages are what put this account under an
 * ad serving limit on 21 Aug 2026 (lifted since; the owner, 19 Nov 2026), so
 * the rules are the ones `adWorthy` keeps on the game pages:
 *
 * - Not on a screen without content: the "connect your account" and error
 *   states render no rail, and this is drawn inside the rail.
 * - Not beside a control. At the foot of the column it sits under the panels,
 *   away from "Plan it", "Copy" and the pin buttons, where a mis-tap would be
 *   an accidental click on our account.
 * - Not on pages that are only a way to other pages (the database index, the
 *   recipe list, the guides index): those carry no ad at all.
 *
 * Below `xl` the column drops under the page, so the unit comes after the
 * content on a phone instead of beside it. ArenaNet's Content Use Policy
 * allows advertising on fan sites as long as it gates nothing; nothing here
 * waits on it.
 */
export default function Gw2RailAd() {
    return <DisplayAd minHeight={250} />;
}
