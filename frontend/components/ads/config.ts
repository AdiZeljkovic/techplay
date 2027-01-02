import { isProductionHost } from "@/lib/host";
import { nobodyThere } from "@/lib/robot";

/**
 * Where advertising is allowed to exist, and under whose account.
 *
 * The publisher ID used to be written out twice — once in the component and
 * once in the script URL in the root layout — which is the same shape of
 * hazard as a cache key spelled in three places. It lives here now.
 *
 * The host check exists because AdSense reported two sites we never added to
 * the account: `127.0.0.1` with 9 page views and `46.224.110.57` with 1. The
 * ID is compiled into the bundle, and nothing looked at the hostname, so a
 * local `npm run dev` session in a browser — or anyone opening the origin by
 * its bare IP — loaded real ad units and billed real impressions against the
 * account. Google's policies allow ads only on sites you have added; an IP
 * address and a loopback address are not sites, and the account was under an
 * ad serving limit at the time (21 Aug 2026; lifted since, per the owner on
 * 19 Nov), so the signal was the last thing it needed.
 *
 * The decision has to be made in the browser: the server renders the same
 * markup for every host, and reading the Host header in the root layout would
 * make every page on the site dynamic to answer a question about advertising.
 */
export const AD_CLIENT = "ca-pub-7427807317921666";

/**
 * False during SSR, on localhost, on the bare origin IP, and on previews.
 *
 * The host list moved to `lib/host.ts` when session recording needed the same
 * answer. Same fact, one copy.
 *
 * And false for a browser nobody is sitting at (lib/robot.ts), and for a piece
 * the newsroom looks at before it is out (app/preview).
 */
export function adsAllowedHere(): boolean {
    return isProductionHost() && !nobodyThere() && !window.location.pathname.startsWith("/preview/");
}

/**
 * A drawing of every ad position, for the hosts that get no ads.
 *
 * Nothing loads from Google off techplay.gg, which also meant nobody could see
 * where the units stand before a release. `?ads=1` on any other host draws a
 * labelled box in each position, with the room the unit keeps; `?ads=0` takes
 * them away again. The choice is kept in this browser. On the real site this
 * is always false: the real units are there, and a reader who types the
 * parameter changes nothing.
 */
const PREVIEW = "tp_ads_preview";

export function adPreviewHere(): boolean {
    if (typeof window === "undefined" || isProductionHost()) return false;

    try {
        const asked = new URLSearchParams(window.location.search).get("ads");
        if (asked === "1" || asked === "0") window.localStorage.setItem(PREVIEW, asked);

        return window.localStorage.getItem(PREVIEW) === "1";
    } catch {
        return false;
    }
}
