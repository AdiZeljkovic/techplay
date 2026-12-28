import "./soon.css";
import { api } from "@/lib/api";

const DISCORD = "https://discord.gg/wPQG9gUMXH";

/* A shirt drawn flat: the cut, the collar, the seams, and the site's mark on the chest. Its cloth colours come from soon.css */
const Tee = ({ kind }: { kind: "dark" | "light" }) => (
  <svg className={`soon__tee soon__tee--${kind}`} viewBox="0 0 600 640" aria-hidden="true">
    <path className="t-in" d="M222 58C262 74 338 74 378 58C352 104 248 104 222 58Z" />
    <path className="t-body" d="M222 58C250 104 350 104 378 58L448 82C480 93 501 112 515 138L590 268L492 322L458 262L462 604C462 613 455 620 446 620H154C145 620 138 613 138 604L142 262L108 322L10 268L85 138C99 112 120 93 152 82Z" />
    <path className="t-fold" d="M142 262C152 330 150 400 176 470C158 440 146 420 140 400ZM458 262C448 330 450 400 424 470C442 440 454 420 460 400ZM300 620C250 612 214 586 196 548C232 586 268 600 330 604Z" />
    <path className="t-rib" d="M222 58C250 104 350 104 378 58L396 64C364 130 236 130 204 64Z" />
    <path className="t-seam" d="M142 262C136 200 142 138 164 80M458 262C464 200 458 138 436 80M19 252L117 306M581 252L483 306M139 596H461" />
    <image href="/brand/mark.png" x="216" y="196" width="168" height="124" />
  </svg>
);

/* The Shop while it has nothing to sell: it says what is coming and where the news will be. The first product added in the
   admin panel puts the shop itself back (page.tsx). */
export async function Soon() {
  const r = await api<any>("/settings", 3600), s = r?.data ?? r ?? {};
  return (
    <section className="soon">
      <div className="wrap soon__in">
        <div className="soon__say">
          <h1>TechPlay merch is coming soon</h1>
          <p>We are getting the first pieces ready. When they are, this is where you will find them, and we will say so on Discord.</p>
          <a className="pill" href={s.discord_url || DISCORD} target="_blank" rel="noopener noreferrer">Join our Discord<span className="disc" aria-hidden="true" /></a>
        </div>
        <div className="soon__rail"><Tee kind="light" /><Tee kind="dark" /></div>
      </div>
    </section>
  );
}
