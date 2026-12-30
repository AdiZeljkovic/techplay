import type { Metadata, Viewport } from "next";
import "./v5.css";
import "./theme.css";
import { Barlow_Condensed, Rubik } from "next/font/google";
import { api, LIVE, ORIGIN, STORAGE } from "@/lib/api";
import { ROBOTS_INDEX } from "@/lib/seo";
import { consentBootstrapScript } from "@/lib/consent";
import ConsentAwareAnalytics from "@/components/analytics/ConsentAwareAnalytics";
import AdSenseScript from "@/components/ads/AdSenseScript";

/* Rubik for the site, Barlow Condensed for the header's menu and small labels; the text of an article is set in Rasa, loaded in
   _story/StoryView.tsx. `subsets` is only what gets preloaded, the other letters come when a page has them: names on this site
   need Rubik's accents, the menu does not. Rubik is asked for as a variable font: one file a subset instead of one a weight. */
const rubik = Rubik({ subsets: ["latin", "latin-ext"], weight: "variable", variable: "--font-rubik" });
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["600"], variable: "--font-barlow" });

/* What an editor sets in the admin under Settings. An API that does not answer leaves the names below. */
const settings = async (): Promise<Record<string, any>> => { const r = await api<any>("/settings", 3600); return r?.data ?? r ?? {}; };

export async function generateMetadata(): Promise<Metadata> {
  const s = await settings(), name = s.site_name || "TechPlay";
  return {
    metadataBase: new URL(ORIGIN),
    title: { default: name, template: `%s ${s.seo_title_separator || "|"} ${name}` },
    description: s.seo_meta_description || "TechPlay puts every game you own in one library, then reads your taste back to you. Plus reviews, release dates and the game catalogue.",
    openGraph: { type: "website", url: ORIGIN, siteName: name, images: s.seo_og_image_default ? [{ url: STORAGE + s.seo_og_image_default }] : [] },
    twitter: { card: s.seo_twitter_card_type || "summary_large_image", site: s.seo_social_twitter },
    robots: ROBOTS_INDEX,
    verification: { google: s.seo_google_verification, yandex: s.seo_yandex_verification, other: { ...(s.seo_bing_verification ? { "msvalidate.01": s.seo_bing_verification } : {}), ...(s.seo_baidu_verification ? { "baidu-site-verification": s.seo_baidu_verification } : {}) } },
    alternates: { types: { "application/rss+xml": [{ url: `${ORIGIN}/rss`, title: "TechPlay RSS Feed" }] } },
    manifest: "/manifest.json",
    icons: {
      icon: [{ url: "/favicon.ico", sizes: "16x16 32x32 48x48" }, { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/icon-512.png", sizes: "512x512", type: "image/png" }],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
  };
}
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 5, themeColor: "#05070A", viewportFit: "cover" };

/* Guest or member is decided before the first paint, from the token this browser holds, so the page never shows one and then the
   other. The server's HTML is the same for everyone. The scroll part turns the smooth glide off while Back restores a position. */
const PREPAINT = `(function(){var d=document.documentElement,t,k=null;try{k=localStorage.getItem('token')}catch(e){}d.dataset.user=k?'member':'guest';try{var w=location.pathname.split('/');if(k&&w[1]==='profile'&&decodeURIComponent(w[2]||'')===JSON.parse(localStorage.getItem('user')).username)d.dataset.mine=''}catch(e){}try{var h=localStorage.getItem('theme');if(h==='light'||(h==='system'&&matchMedia('(prefers-color-scheme: light)').matches))d.dataset.theme='light'}catch(e){}addEventListener('popstate',function(){d.style.scrollBehavior='auto';clearTimeout(t);t=setTimeout(function(){d.style.scrollBehavior=''},400)})})()`;

/* Measuring is for the live site only: a visit to a dev box or a preview would otherwise be counted as a reader. */
const GA = process.env.NEXT_PUBLIC_GA_ID || "G-0J974Y0X23";
/* The order matters and is why these are plain scripts: the queue, the consent answer nginx gives for the reader's country
   (/consent, synchronous on purpose), the config, and only then the library, relayed through our own domain (app/proxy). */
/* An address that holds a key (a password link, a sign-in code) is reported without its query, and not
   recorded by Clarity at all. next.config.ts keeps the same addresses out of the referrer. */
/* Clarity is not told about consent here because it reads Google's Consent Mode signals by itself (analytics_storage, ad_storage):
   the ones /consent sets by country and Google's own message updates. Without them it sets no cookie in the EEA, the UK or
   Switzerland. Microsoft: learn.microsoft.com/clarity/setup-and-installation/consent-management, read 30 Dec 2026. */
const KEYED = "/[?&](token|code|email|signature)=/.test(location.search)";
const Measure = () => (
  <>
    <script dangerouslySetInnerHTML={{ __html: consentBootstrapScript() }} />
    {/* eslint-disable-next-line @next/next/no-sync-scripts */}
    <script src="/consent" />
    <script dangerouslySetInnerHTML={{ __html: `gtag('js',new Date());gtag('config','${GA}',Object.assign({send_page_view:true,transport_url:location.origin+'/proxy/ga'},${KEYED}?{page_location:location.origin+location.pathname}:{}));(function(){var s=document.createElement('script');s.async=true;s.src='/proxy/gtag?id=${GA}';document.head.appendChild(s)})()` }} />
    <script dangerouslySetInnerHTML={{ __html: `(function(){if(["techplay.gg","www.techplay.gg"].indexOf(location.hostname)===-1||${KEYED})return;(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,"clarity","script","yr5au7jrmx")})()` }} />
  </>
);

/* Every click is a full page load, so the browser starts it as soon as the pointer rests on a link. Fetched, never run ahead:
   a page run ahead would count a visit and an ad nobody saw. Browsers without this wait for the click. */
const AHEAD = JSON.stringify({ prefetch: [{ eagerness: "moderate", where: { and: [
  { href_matches: "/*" },
  { not: { href_matches: ["/api/*", "/admin*", "/proxy/*", "/storage/*", "/consent", "/unsubscribe*", "/__dev/*"] } },
  { not: { selector_matches: "[rel~=nofollow], [target=_blank], [download], [data-stay]" } },
] } }] });

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await settings(), name = s.site_name || "TechPlay";
  const graph = [
    {
      "@context": "https://schema.org", "@type": s.seo_organization_type || "Organization", "@id": `${ORIGIN}/#organization`, name: s.seo_organization_name || name, url: ORIGIN,
      logo: { "@type": "ImageObject", url: s.seo_organization_logo ? STORAGE + s.seo_organization_logo : `${ORIGIN}/icon-512.png` },
      sameAs: [s.facebook_url, s.instagram_url, s.twitter_url || (s.seo_social_twitter ? `https://x.com/${String(s.seo_social_twitter).replace("@", "")}` : null), s.youtube_url, s.tiktok_url, s.discord_url].filter(Boolean),
      publishingPrinciples: `${ORIGIN}/about#editorial`, correctionsPolicy: `${ORIGIN}/about#editorial`, ownershipFundingInfo: `${ORIGIN}/impressum`,
      ...(s.seo_organization_legal_name ? { legalName: s.seo_organization_legal_name } : {}), ...(s.seo_organization_founding_year ? { foundingDate: String(s.seo_organization_founding_year) } : {}),
      ...(s.seo_address_street && s.seo_address_country ? { address: { "@type": "PostalAddress", streetAddress: s.seo_address_street, addressLocality: s.seo_address_city, postalCode: s.seo_address_postal, addressCountry: s.seo_address_country } } : {}),
      contactPoint: [["editorial", "redakcija"], ["sales", "marketing"], ["customer support", "support"]].map(([contactType, box]) => ({ "@type": "ContactPoint", contactType, email: `${box}@techplay.gg`, url: `${ORIGIN}/contact` })),
    },
    {
      "@context": "https://schema.org", "@type": "WebSite", "@id": `${ORIGIN}/#website`, name, url: ORIGIN, publisher: { "@id": `${ORIGIN}/#organization` },
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${ORIGIN}/games?search={search_term_string}` }, "query-input": "required name=search_term_string" },
    },
  ];
  return (
    <html lang="en" data-user="guest" data-hd="b" className={`${rubik.variable} ${barlow.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT }} />
        {graph.map((g) => <script key={g["@id"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(g).replace(/</g, "\\u003c") }} />)}
        <link rel="preconnect" href={new URL(STORAGE).origin} crossOrigin="anonymous" />
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: AHEAD }} />
        {LIVE && <Measure />}
      </head>
      <body style={{ margin: 0, background: "var(--x-page)" }} suppressHydrationWarning>
        {LIVE && <ConsentAwareAnalytics />}
        <AdSenseScript />
        {children}
      </body>
    </html>
  );
}