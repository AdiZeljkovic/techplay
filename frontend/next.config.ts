import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== 'production';

/*
 * The dev box is opened from other machines, by its address on the home
 * network. Next refuses its own dev resources to any origin but localhost, and
 * the policies below do not know the address either, so it is named once here,
 * and so is the domain it is reached by from outside: a comma-separated list.
 * Empty in production and on a plain `npm run dev`; see deployment/dev/. Not tied
 * to isDev: the box also serves a built copy, which needs its pictures too.
 */
// PayPal's buttons are a script, a frame and calls back to PayPal. Left out of the policy, the browser refuses the script and
// the buttons never appear. The sandbox answers on its own hostname and only ever in development.
const PAYPAL = 'https://www.paypal.com https://www.paypalobjects.com' + (isDev ? ' https://www.sandbox.paypal.com' : '');

const devHosts = (process.env.NEXT_DEV_HOST ?? '').split(',').filter(Boolean);
// Where uploads are served from: the one remote place the image resizer may read (see images below).
const storageAt = new URL(process.env.NEXT_PUBLIC_STORAGE_URL || 'https://api-beta.techplay.gg/storage');

const nextConfig: NextConfig = {
    ...(devHosts.length ? { allowedDevOrigins: devHosts } : {}),

    // Debug logging is for development; production keeps only errors.
    compiler: {
        removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
    },

  // Security Headers
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            /*
             * strict-origin-when-cross-origin, which is one of the two values
             * Google names for its consent message to be eligible to show:
             * "Messages may not be eligible to show on web if the
             * referrer-policy isn't configured to share the 'Referrer' header
             * on cross-origin requests."
             *
             * origin-when-cross-origin did share it, so this may well have been
             * fine already — the only difference is that this one withholds the
             * referrer on an HTTPS-to-HTTP downgrade, which is a thing we never
             * want to leak anyway. Strictly more private, and it removes a
             * documented reason for the consent message not to appear.
             */
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains'
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // 'unsafe-inline' stays: Next's hydration bootstrap and the JSON-LD
              // blocks are inline scripts, and there is no nonce pipeline here.
              //
              // 'unsafe-eval' is development only. React Refresh needs it; a
              // production bundle does not, and leaving it on hands any XSS the
              // ability to build code out of strings. Verified against a real
              // production build — pages, ads and the Turnstile widget included
              // — before it was taken away.
              //
              // fundingchoicesmessages.google.com is Google's own CMP — the
              // consent message itself, which adsbygoogle.js fetches from a
              // different host than it was loaded from. It is listed in all
              // Clarity is a wildcard on purpose: it serves the tag from
              // www.clarity.ms but ships the recordings to whichever of
              // a.clarity.ms … z.clarity.ms the region resolves to, so naming
              // one host works until it does not. img-src is already `*`, which
              // covers c.bing.com and c.clarity.ms.
              //
              // three of script-src, connect-src and frame-src below because a
              // CSP failure here is silent in exactly the wrong way: the tag
              // loads, no message is ever drawn, every European reader keeps
              // the denied default, and AdSense goes on reporting that we have
              // no CMP while we believe we have one.
              `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://www.google-analytics.com https://accounts.google.com https://pagead2.googlesyndication.com https://tpc.googlesyndication.com https://adservice.google.com https://fundingchoicesmessages.google.com https://challenges.cloudflare.com https://*.adtrafficquality.google https://static.cloudflareinsights.com https://*.clarity.ms ${PAYPAL}`,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com data:",
              // Permissive img-src to allow all CDNs (avatars, banners, game covers, ads)
              "img-src * data: blob:",
              // AdSense asks for some ads with fetch() and draws them in a SafeFrame whose
              // host is a hash under safeframe.googlesyndication.com. Neither was allowed:
              // on 30 Dec 2026 the homepage's three banners were refused by connect-src
              // and frame-src while the units on the next page, asked for the older way,
              // filled. Hence googleads.g.doubleclick.net in connect-src and the
              // googlesyndication wildcard in both.
              //
              // api.techplay.gg has never resolved and wss on :8080 stopped being reachable
              // when Reverb moved behind nginx — echo.ts already refuses any port but
              // 443. Both were widening connect-src for destinations that cannot be
              // reached. The loopback and backend.test entries are the dev origins and
              // are gated the same way 'unsafe-eval' is above.
              `connect-src 'self' blob: https://api-beta.techplay.gg wss://api-beta.techplay.gg${isDev ? " http://backend.test https://backend.test http://127.0.0.1:8001 http://127.0.0.1:8000" : ""}${devHosts.map((host) => ` http://${host}:8000`).join("")} https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://stats.g.doubleclick.net https://www.facebook.com https://connect.facebook.net https://accounts.google.com https://*.adtrafficquality.google https://www.google.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://fundingchoicesmessages.google.com https://38wzs9wt1a.execute-api.eu-central-1.amazonaws.com https://glitchtip.techplay.gg https://*.clarity.ms https://c.bing.com ${PAYPAL}`,
              // iframes: YouTube, Twitter/X, Instagram, Facebook, Google Ads, Google Sign-In
              `frame-src 'self' ${PAYPAL} https://www.youtube.com https://www.youtube-nocookie.com https://twitter.com https://x.com https://platform.twitter.com https://www.instagram.com https://www.facebook.com https://accounts.google.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://fundingchoicesmessages.google.com https://www.google.com https://*.adtrafficquality.google https://challenges.cloudflare.com`,
              "media-src 'self' blob: https://api-beta.techplay.gg",
              // The 3D owl's decoder runs as WebAssembly in a worker made from a blob.
              "worker-src 'self' blob:",
              "object-src 'none'",
              /*
               * Clickjacking, said the way browsers still read it.
               *
               * X-Frame-Options above is the older header and covers the same
               * ground, but it has no standard and browsers differ on what it
               * means inside nested frames. `frame-ancestors` is the one in the
               * spec, and where both are present it wins — so this is the rule
               * that will still be enforced when the other stops being.
               */
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self' https://accounts.google.com",
            ].join('; ')
          },
          {
            key: 'Link',
            value: '<https://api-beta.techplay.gg>; rel=preconnect; crossorigin'
          },
        ],
      },
      // These addresses hold a key; the next page must not be told what it was.
      ...['/reset-password', '/auth/callback'].map((source) => ({
        source,
        headers: [{ key: 'Referrer-Policy', value: 'strict-origin' }],
      })),
      /*
       * Artwork in public/ is served with Next's four-hour default, so the
       * quicklink tiles, rank badges and page heroes are re-fetched several
       * times a day for files that never change. They are versioned by name:
       * replacing the art means a new filename, so a month is safe.
       *
       * The extension in the pattern is load-bearing. This first read
       * `/gta6/:file*`, and `*` makes the segment optional — so it matched the
       * **page** `/gta6` and its six children as well as the seventeen images
       * in `public/gta6/`. Those pages went out with a thirty-day
       * `Cache-Control` meant for artwork, and an HTML page cannot be cached
       * that way: the script names inside it change with every build, so a
       * reader holding yesterday's HTML asks for chunks that no longer exist
       * and gets a page with no JavaScript at all.
       *
       * Only `/gta6` has routes today. The others are guarded the same way
       * because the trap is the pattern, not the folder.
       */
      ...[
        '/images/:file*', '/ranks/:file*', '/art/:file*', '/brand/:file*', '/menu/:file*', '/tools/:file*', '/about/:file*', '/gw2/:file*', '/community/:file*',
        // Brand marks sit at the root and are on every page.
        '/techplay-logo.png', '/techplay-mark.png', '/logo.png',
        '/favicon.ico', '/favicon-16x16.png', '/favicon-32x32.png', '/apple-touch-icon.png',
        '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png',
      ].map((source) => ({
        // `:file*` alone matches the bare prefix too. Requiring an image
        // extension keeps this to the files it was written for.
        source: source.endsWith('/:file*')
          ? source.replace('/:file*', '/:file(.*\.(?:png|jpe?g|webp|avif|svg|gif|ico))')
          : source,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=604800' }],
      })),

      // The GTA 6 artwork, now that the pages of the same name are out of it.
      {
        source: '/gta6/:file(.*\.(?:png|jpe?g|webp|avif|svg|gif|ico))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=604800' }],
      },
    ];
  },

  // Performance: Enable compression
  compress: true,

  reactStrictMode: true,
  poweredByHeader: false,

  // Images: optimisation is OFF by default and opted into per image.
  //
  // Off by default because game covers are an external catalogue of ~187k
  // titles, already WebP on MobyGames' CDN. Running those through the
  // optimiser fills the disk with variants of art somebody else already
  // optimised. That reasoning has not changed.
  //
  // What it also did, though, was drop `srcset` and `sizes` from OUR uploads,
  // which are stored raw and are where the weight actually is. HeroSlider
  // passes sizes="(max-width: 1024px) 100vw, 45vw" and the production HTML
  // carried neither attribute, so a 412px phone downloaded a 1170x658 JPEG.
  //
  // So the switch is inverted: optimisation is on, and everything that is not
  // ours — game covers, Steam icons, Discord avatars — carries `unoptimized`
  // at the call site. Those are small and already served by a CDN.
  //
  // It has to be this way round. Two narrower approaches were tried and both
  // are impossible in Next 16: a custom loader disables the built-in
  // /_next/image endpoint entirely, and `unoptimized: true` in config does the
  // same, so a per-image `unoptimized={false}` has no endpoint to call.
  images: {
    // WebP only. AVIF encodes far slower and these are resized on demand.
    formats: ['image/webp'],

    // A resized variant of an immutable upload never changes.
    minimumCacheTTL: 31536000,

    // Trimmed from the default: nothing here is served at 2K or 4K, and every
    // extra width is another cached file per image.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],

    // Next.js 16 requires every quality value used by <Image quality={...}> to be declared
    // lib/shot.ts asks for 75 and nothing else. Five were declared, and each was one more file per width that
    // anybody could ask this server to make.
    qualities: [75],

    // Next will not fetch from a private address, which is where the dev API is.
    ...(devHosts.length ? { dangerouslyAllowLocalIP: true } : {}),

    // What may be fetched from elsewhere and resized here. Every host on this list is a host anybody on the internet can
    // make this server download from and re-encode, so it is exactly what lib/shot.ts sends through /_next/image and no
    // wider: our own uploads, and on a dev box its own API.
    //
    // Steam and MobyGames used to be here, and being here is what let them hurt us. Their images carry `unoptimized` at
    // the call site, except one gallery, which forgot, and that single omission became 115,436 of the 134,535 requests
    // the optimiser served: each one a fetch of somebody else's 380 KB JPEG, decoded and re-encoded, on a four-core box.
    // They queued, never drained, and on 18.08.2026 that took every route on techplay.gg to 502.
    //
    // Discord, Gravatar, ui-avatars and ArenaNet's CDN stayed listed until 30.12.2026 for no caller at all: nothing sent
    // them through the resizer, so they were the same exposure without the use. So were localhost and 127.0.0.1.
    remotePatterns: [
      ...devHosts.map((hostname) => ({ hostname })),
      { protocol: 'https' as const, hostname: 'api-beta.techplay.gg', pathname: '/storage/**' },
      ...(storageAt.hostname === 'api-beta.techplay.gg' ? [] : [{ protocol: storageAt.protocol.replace(':', '') as 'http' | 'https', hostname: storageAt.hostname, pathname: `${storageAt.pathname.replace(/\/$/, '')}/**` }]),
    ],
  },

  /**
   * Editor-managed redirects, applied.
   *
   * There are 21 of them in the admin and they have never done anything: the
   * endpoint that serves them says it is "for caching in frontend middleware"
   * and no middleware was ever built — the file that used to exist was
   * removed with maintenance mode. Verified live before wiring this: an old
   * slug answered 200 instead of 301, which is duplicate content on a site
   * whose whole point is search reach.
   *
   * The address is NEXT_PRIVATE_API_URL, not the public one. A request from
   * this box to our own public hostname goes out to Cloudflare and comes
   * back a 403 challenge; !res.ok then returned an empty list, silently, on
   * every build. Verified 18 Aug 2026: zero of the twenty-one redirects were
   * in routes-manifest.json. It is loud now, because silence here looks
   * exactly like "there are no redirects".
   *
   * Read at build rather than per request, so there is no runtime cost and no
   * middleware to reintroduce. The trade is that a redirect added in the admin
   * takes effect on the next deploy, not immediately.
   */
  async redirects() {
    const backendBase = (process.env.NEXT_PRIVATE_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1").replace(/\/$/, '');

    /*
     * The help centre has exactly one address, and this is what enforces it.
     *
     * Its pages live at /help/* in this repo, which means they are reachable
     * three ways unless something stops it:
     *
     *     techplay.gg/help/connections/x        the repo path, on the main host
     *     help.techplay.gg/help/connections/x   the repo path, on the subdomain
     *     help.techplay.gg/connections/x        the address we publish
     *
     * Three URLs, one page. Google picks whichever it likes, splits the
     * ranking signal between them, and the canonical tag is only a hint. A 301
     * is not a hint.
     *
     * No host condition, deliberately: the rule reads the same on both
     * hostnames and closes both duplicates with one line. There is no loop,
     * because redirects are matched against the *incoming* path and the host
     * rewrite that turns /connections/x back into /help/connections/x runs
     * afterwards and internally — it never becomes a request.
     *
     * Declared outside the try below so that an unreachable API, which empties
     * the editor's redirect list for that build, cannot also reopen the
     * duplicates.
     */
    const helpHostname = process.env.NEXT_PUBLIC_HELP_HOST || 'help.techplay.gg';
    // Only where that hostname exists. On a dev box /help is the help centre.
    const helpDuplicates = !/^https:\/\/(www\.)?techplay\.gg/.test(process.env.NEXT_PUBLIC_APP_URL ?? '') ? [] : [
      { source: '/help', destination: `https://${helpHostname}/`, statusCode: 301 },
      { source: '/help/:path*', destination: `https://${helpHostname}/:path*`, statusCode: 301 },
    ];

    // Folders the redesign renamed or folded into a panel or another page.
    const moved = [
      { source: '/hub/:path*', destination: '/:path*', statusCode: 301 },
      { source: '/tech/:path*', destination: '/hardware/:path*', statusCode: 301 },
      { source: '/team', destination: '/about', statusCode: 301 },
      // The Feed, everything in one stream, is gone (29 Dec 2026). A filtered address goes to its section.
      ...[['reviews', '/reviews'], ['tech', '/hardware'], ['guides', '/guides']].map(([value, destination]) => (
        { source: '/latest', has: [{ type: 'query' as const, key: 'type', value }], destination, statusCode: 301 as const }
      )),
      { source: '/latest', destination: '/news', statusCode: 301 },
      { source: '/games/platform/playstation-5', destination: '/games/platform/ps5', statusCode: 301 },
      { source: '/games/platform/nintendo-switch', destination: '/games/platform/switch', statusCode: 301 },
    ];

    try {
      const res = await fetch(`${backendBase}/redirects`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) { console.error("[redirects] " + backendBase + "/redirects answered " + res.status + " — no redirects in this build"); return [...helpDuplicates, ...moved]; }
      const rows: Array<{ source_url?: string; target_url?: string; status_code?: number }> = await res.json();

      // The router reads ":", "(", "*", "+" and "{" in either address as a pattern, and one it cannot parse fails the
      // whole build. A rule that is not plain addresses is therefore left out, and said so, instead of taking a deploy
      // down with it. The admin form refuses to save one (App\Models\Redirect::plain); this is for a row that got in
      // some other way.
      const plain = /^\/[A-Za-z0-9/_.~%-]*$/;
      const pattern = /[:()*+{}]/;
      const builds = (source: string, to: string) => {
        if (!plain.test(source)) return false;
        if (to.startsWith('/')) return !to.startsWith('//') && plain.test(to.split(/[?#]/)[0]) && !pattern.test(to);
        try { const at = new URL(to); return at.protocol === 'https:' && plain.test(at.pathname) && !pattern.test(at.search + at.hash); } catch { return false; }
      };

      // Seeded with the two rules above: Next throws on a duplicate source,
      // and an editor is perfectly able to have typed /help into the admin.
      const seen = new Set<string>([...helpDuplicates, ...moved].map((r) => r.source));

      return [...helpDuplicates, ...moved, ...rows.flatMap((r) => {
        const source = (r.source_url || '').trim();
        const destination = (r.target_url || '').trim();
        // Next throws on a duplicate source, and a rule pointing at itself is
        // a redirect loop the moment it is applied.
        if (!source.startsWith('/') || !destination || source === destination) return [];
        if (!builds(source, destination)) { console.error("[redirects] left out, not a plain address: " + source + " -> " + destination); return []; }
        if (seen.has(source)) return [];
        seen.add(source);
        // The editor picks 301 or 302 in the admin; `permanent: true` would
        // silently turn every one of them into a 308.
        return [{ source, destination, statusCode: r.status_code || 301 }];
      })];
    } catch {
      // A build must not fail because the API was briefly unreachable — but
      // the duplicate-closing rules are ours and do not depend on it.
      return [...helpDuplicates, ...moved];
    }
  },

  async rewrites() {
    const backendBase = (process.env.NEXT_PUBLIC_API_URL || 'https://api-beta.techplay.gg/api/v1').replace(/\/api\/v1\/?$/, '');

    /*
     * The help centre is a second hostname over the same application.
     *
     * Its pages live at /help/* in this repo and are served from
     * help.techplay.gg/*. Keeping the internal paths under /help is not
     * cosmetic: page_seo rows key on the path, and a subdomain rooted at "/"
     * would collide with the homepage's own "/" row.
     *
     * These have to be `beforeFiles`. `afterFiles` runs only once the
     * filesystem has been consulted, and the filesystem has a route for "/" —
     * so the root of the subdomain would serve the main site's homepage and
     * every other rule here would look like it worked.
     *
     * Which is also why the first three rules exist. `beforeFiles` intercepts
     * everything, so the framework's own paths have to be handed back
     * explicitly or /_next/image and the analytics relay would be rewritten
     * into /help and 404. The last rule's `(?!.*\.)` covers the rest of that
     * hazard: anything with a dot in it is a file in public/ — the logo, the
     * favicon, the manifest — and is left to the filesystem. Help URLs are
     * slugs and never contain one.
     */
    const helpHost = process.env.NEXT_PUBLIC_HELP_HOST || 'help.techplay.gg';
    const onHelpHost = [{ type: 'host' as const, value: helpHost }];

    return {
      beforeFiles: [
        { source: '/_next/:path*', has: onHelpHost, destination: '/_next/:path*' },
        { source: '/api/:path*', has: onHelpHost, destination: '/api/:path*' },
        { source: '/proxy/:path*', has: onHelpHost, destination: '/proxy/:path*' },
        { source: '/:path((?!.*\\.).*)', has: onHelpHost, destination: '/help/:path' },
      ],

      afterFiles: [
        // /feed i /rss nemaju rewrite: app/feed/route.ts i app/rss/route.ts
        // postoje, a filesystem rute pobjedjuju afterFiles rewrite — pa ovi
        // nikad nisu ni opalili. Da jesu, vodili bi kroz javno ime i Cloudflare
        // challenge, umjesto kroz interni poziv s tokenom koji rute rade.

        // IndexNow's ownership proof. The protocol wants the key file on the
        // same host as the URLs being submitted, and the URLs are ours while
        // the key lives in the backend's settings — so the frontend serves it
        // by proxy rather than by keeping a second copy that can drift.
        //
        // Scoped to the key's own shape (tp + hex) so this cannot shadow
        // robots.txt, sitemap.xml or anything else ending in .txt.
        {
          source: '/:key(tp[a-f0-9]{24,48}).txt',
          destination: `${backendBase}/:key.txt`,
        },
      ],

      fallback: [],
    };
  },
};

export default nextConfig;
