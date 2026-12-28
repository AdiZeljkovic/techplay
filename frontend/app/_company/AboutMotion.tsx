"use client";
import { useEffect } from "react";

/* The page's only motion: blocks below the fold rise once as they are reached. Skipped with reduced motion; without script the
   page is simply all there. */
export function AboutMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".abt");
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const fold = innerHeight * 0.92;
    const els = [...root.querySelectorAll<HTMLElement>("[data-rv]")].filter((e) => e.getBoundingClientRect().top > fold);
    els.forEach((e) => e.classList.add("rv-wait"));
    const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { x.target.classList.remove("rv-wait"); io.unobserve(x.target); } }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return null;
}
