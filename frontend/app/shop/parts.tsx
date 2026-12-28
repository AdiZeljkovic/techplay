"use client";

/* A product's one picture. Without one (an old cart line, or a product added with no image) the frame shows the TechPlay mark, never a broken image. */
export function Pic({ src, className = "" }: { src: string | null | undefined; className?: string }) {
  return src
    ? <img className={`mk__pic ${className}`} src={src} alt="" loading="lazy" />
    : <span className={`mk__pic mk__ph ${className}`} aria-hidden="true"><img src="/brand/mark.png" alt="" /></span>;
}

