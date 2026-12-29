import { useEffect, useState } from "react";

/* A frame that shows one big picture of several: the one on screen is loaded, the next a moment later, the rest when they are
   reached. Stacked pictures count as visible, so loading="lazy" alone fetched all five at once. */
export function useNear(i: number, n: number) {
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([i]));
  if (!seen.has(i)) setSeen(new Set([...seen, i]));
  useEffect(() => {
    const t = setTimeout(() => setSeen((p) => new Set([...p, (i + 1) % n])), 1200);
    return () => clearTimeout(t);
  }, [i, n]);
  return (k: number) => seen.has(k);
}
