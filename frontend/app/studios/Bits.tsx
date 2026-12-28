"use client";
import { useEffect } from "react";

/* These pages have no sticky bar to turn the header solid */
export function Solid() {
  useEffect(() => { const h = document.getElementById("hdr"), f = () => h?.classList.toggle("is-solid", scrollY > 48); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  return null;
}

