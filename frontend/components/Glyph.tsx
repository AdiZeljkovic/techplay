import glyphs from "@/lib/glyphs.json";

export const Glyph = ({ n, label }: { n: keyof typeof glyphs; label?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}><path d={glyphs[n]} /></svg>
);
