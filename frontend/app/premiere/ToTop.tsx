"use client";

/* The way back up, as production's footer has it. A button, so the prototype's link handler leaves it alone. */
export function ToTop() {
  const up = () => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return <button type="button" className="ftx__up" onClick={up}>Back to top<i aria-hidden="true" /></button>;
}
