import { after, NextRequest, NextResponse } from "next/server";
import { claimsDesktopChrome, oneOfTheFleet } from "@/lib/robot";

const GA_UPSTREAM = "https://www.google-analytics.com";

/**
 * Our own counter, fed from the same wire.
 *
 * Google Analytics counts active users only from readers who granted consent,
 * which here is 2-7% of them — 11 people on 8 September 2026, against 1,568
 * clients that had actually run the tag. This relay already sees all of them.
 * So it hands a copy to our own API, which stores no identifier and therefore
 * needs no permission to count.
 *
 * Both forwards happen after the browser has been answered and neither can
 * delay it. If the token is unset the copy is simply not sent: a site that
 * cannot reach its own analytics must still reach Google.
 */
const OURS = process.env.ANALYTICS_INGEST_URL
    || "https://api-beta.techplay.gg/api/v1/analytics/collect";
const OURS_TOKEN = process.env.ANALYTICS_INGEST_TOKEN || "";

/** GA's collection endpoints. Anything else is not ours to relay. */
const ALLOWED = new Set(["g/collect", "collect", "j/collect", "mp/collect", "debug/mp/collect"]);

async function proxy(request: NextRequest, path: string[]): Promise<NextResponse> {
    const upstreamPath = "/" + path.join("/");

    if (!ALLOWED.has(path.join("/"))) {
        return new NextResponse(null, { status: 404 });
    }
    const { searchParams } = new URL(request.url);

    /*
     * Whose visit this is, said in the one place GA4 will read it.
     *
     * Geography is derived from the IP that opens the connection, and once a
     * hit is relayed that is this server — so without this every reader in the
     * world files as one datacentre in Germany, which is worse for a report
     * than the readers we were losing. `_uip` / `_uipv6` are what Google's own
     * server-side Tag Manager sends when it forwards to /g/collect for exactly
     * this reason. The X-Forwarded-For header below is not enough on its own;
     * GA does not read it.
     *
     * Not officially documented for this endpoint, so it is verified against
     * Realtime after deploying rather than assumed.
     */
    const clientIp =
        request.headers.get("cf-connecting-ip") ||
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        request.headers.get("x-real-ip") ||
        "";

    if (clientIp && !searchParams.has("_uip") && !searchParams.has("_uipv6")) {
        searchParams.set(clientIp.includes(":") ? "_uipv6" : "_uip", clientIp);
    }

    const qs = searchParams.toString();
    const upstreamUrl = `${GA_UPSTREAM}${upstreamPath}${qs ? `?${qs}` : ""}`;
    const userAgent = request.headers.get("user-agent") || "";

    const upstreamHeaders: Record<string, string> = {
        "User-Agent": userAgent,
        "X-Forwarded-For": clientIp || "127.0.0.1",
    };

    // Forward Content-Type for POST requests
    const contentType = request.headers.get("content-type");
    if (contentType) upstreamHeaders["Content-Type"] = contentType;

    const body =
        request.method !== "GET" && request.method !== "HEAD"
            ? await request.arrayBuffer()
            : undefined;

    // A robot's visit is counted by us, as a robot, and not reported to Google as a reader (lib/robot.ts).
    const platform = searchParams.get("uap") ?? "";
    const robot = (claimsDesktopChrome(userAgent) && !platform)
        || oneOfTheFleet({ ua: userAgent, platform, screen: searchParams.get("sr") ?? "", language: searchParams.get("ul") ?? "" });

    // Genuinely fire-and-forget. Awaiting Google before answering the browser
    // meant every page_view held the event loop and a socket open — on a
    // single Node process, that is the first thing to saturate under a spike.
    if (!robot) after(async () => {
        try {
            await fetch(upstreamUrl, {
                method: request.method,
                headers: upstreamHeaders,
                body: body ? body : undefined,
                // These run after the reply, so nobody is waiting for them, and a Google that
                // answers slowly would otherwise hold a socket open for every page view.
                signal: AbortSignal.timeout(5000),
            });
        } catch {
            // upstream errors are not the visitor's problem
        }
    });

    if (OURS_TOKEN) {
        /*
         * The address and user agent travel as fields, not as this request's
         * own: by the time our API sees it, the connection belongs to this
         * Next process rather than to the reader.
         *
         * `sec-ch-ua` travels as a yes or no. Whether it is present is the one
         * reliable way to tell a real Chrome from something wearing its name —
         * every Chrome and Edge has sent it since 2021 — and it is a signal
         * that only exists here, on the browser's own request.
         */
        const params: Record<string, string> = {};
        searchParams.forEach((value, key) => { params[key] = value; });

        after(async () => {
            try {
                await fetch(OURS, {
                    method: "POST",
                    signal: AbortSignal.timeout(5000),
                    headers: {
                        "Content-Type": "application/json",
                        "X-Analytics-Token": OURS_TOKEN,
                    },
                    body: JSON.stringify({
                        params,
                        ip: clientIp || "0.0.0.0",
                        ua: userAgent,
                        hints: Boolean(request.headers.get("sec-ch-ua")),
                        /*
                         * Where they are, from the one place that knows.
                         *
                         * GA's payload carries `_tu`, which looks like a
                         * country code and is not one — it read "BA" on all
                         * 4,207 hits measured, including the ones arriving
                         * from Bing and DuckDuckGo. Cloudflare sits in front
                         * of every request and resolves the address it
                         * actually received; that is the real answer, and it
                         * arrives without us keeping the address to get it.
                         */
                        country: request.headers.get("cf-ipcountry") || null,
                    }),
                });
            } catch {
                // Our own counter failing is not the visitor's problem either,
                // and it must never become Google's.
            }
        });
    }

    /*
     * Always 204 so the browser does not retry — and never stored. gtag sends
     * small hits by GET, and a cached 204 at the edge would answer the next
     * reader's page view without it ever reaching Google. That failure is
     * completely silent: the beacon looks delivered from every side.
     */
    return new NextResponse(null, {
        status: 204,
        headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
    });
}

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ path: string[] }> }
) {
    const { path } = await params;
    return proxy(request, path);
}

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ path: string[] }> }
) {
    const { path } = await params;
    return proxy(request, path);
}
