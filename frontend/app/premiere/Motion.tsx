"use client";
import { useEffect } from "react";

/* The front page's motion. Blocks rise in once as they reach the screen, a row from left to right; bars fill when their card lands;
   lazy pictures fade in when they arrive. Nothing is hidden without this script, with reduced motion, or with the prototype's switch.
   Each entry: what rises, and the gap in ms between neighbours that arrive together. */
const BLOCKS: [string, number][] = [
  [".hd, .qs__h, .rel__head", 0],
  [".ltn > *", 70], [".lte > *", 60],
  [".rel__deck > .rt", 60], [".rj > li", 40],
  [".lm__top", 0], [".stores li", 50],
  [".rvf__big", 0], [".rvf__row > li", 50], [".ctg > li", 60], [".dsk__row > li", 40], [".hh > li", 60], [".fd > *", 70],
  [".hm-hub, .hubx", 90], [".hm-tl > a", 70],
  [".mz > a", 50], [".hm-er", 0], [".ww", 0],
  [".ad > div", 0],
];
const PICS = ".ltn__p > img, .lte__p > img, .mz img, .hm-er__p img, .hm-tl img, .hm-hub__p > img:first-child";

export function Motion() {
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main || !("IntersectionObserver" in window)) return;
    if (document.documentElement.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    /* only what is still below the screen waits; what the visitor already sees is left alone,
       and so is what sits off to the side in a row that scrolls sideways, which would never arrive by scrolling down */
    const fold = innerHeight * 0.94, wide = innerWidth, gap = new Map<Element, number>();
    for (const [sel, ms] of BLOCKS) {
      main.querySelectorAll<HTMLElement>(sel).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height === 0 || r.top < fold || r.left >= wide || r.right <= 0) return;
        el.dataset.mo = "wait"; gap.set(el, ms);
      });
    }
    /* the huge top margin counts everything above the screen as arrived, so a jump down the page leaves nothing hidden behind it */
    const io = new IntersectionObserver((list) => {
      const row = new Map<Element | null, number>();
      const seen = list.filter((e) => e.isIntersecting).sort((a, b) => (a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      for (const e of seen) {
        const el = e.target as HTMLElement, k = row.get(el.parentElement) ?? 0;
        row.set(el.parentElement, k + 1);
        el.style.setProperty("--mo-d", `${k * (gap.get(el) ?? 0)}ms`);
        el.dataset.mo = "in"; io.unobserve(el);
      }
    }, { rootMargin: "100000px 0px -7% 0px" });
    gap.forEach((_, el) => io.observe(el));

    const pics: [HTMLImageElement, () => void][] = [];
    main.querySelectorAll<HTMLImageElement>(PICS).forEach((img) => {
      if (img.complete) return;
      img.dataset.moImg = "wait";
      const done = () => { img.dataset.moImg = "in"; };
      img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true });
      pics.push([img, done]);
    });

    return () => {
      io.disconnect();
      gap.forEach((_, el) => { delete (el as HTMLElement).dataset.mo; (el as HTMLElement).style.removeProperty("--mo-d"); });
      for (const [img, done] of pics) { img.removeEventListener("load", done); img.removeEventListener("error", done); delete img.dataset.moImg; }
    };
  }, []);
  return null;
}
