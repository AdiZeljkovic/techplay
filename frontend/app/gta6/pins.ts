import { KINDS } from "@/lib/gtaKinds";

/* The pins, drawn once per kind and then stamped. Far out a pin is a dot; close up, or when few are on, it is a disc with its glyph. */
const INK = "#0E0C12", PX = 64, TICK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';

export const pinSize = (zoom: number, shown: number) => {
  if (zoom >= 4.5) return 15;
  if (zoom >= 3.5) return 13;
  if (shown <= 160) return zoom < 1.5 ? 9 : 11;
  if (zoom >= 2.5) return shown <= 1200 ? 11 : 6;
  return zoom < 1.5 ? 3.5 : 4.5;
};

export type Sprites = { paint: (c: CanvasRenderingContext2D, x: number, y: number, r: number, kind: string, done: boolean) => void };

const glyph = (inner: string, stroke: string) => new Promise<HTMLImageElement | null>((ok) => {
  const i = new Image(PX, PX);
  i.onload = () => ok(i); i.onerror = () => ok(null);
  i.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${PX}" height="${PX}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`)}`;
});

let made: Promise<Sprites> | null = null;
export const sprites = () => (made ??= draw());

async function draw(): Promise<Sprites> {
  const disc = new Map<string, HTMLCanvasElement>(), colour = new Map(KINDS.map((k) => [k.k, k.c]));
  const stamp = (key: string, fill: string, edge: string, img: HTMLImageElement | null) => {
    const c = document.createElement("canvas"); c.width = c.height = PX;
    const x = c.getContext("2d"); if (!x) return;
    x.beginPath(); x.arc(PX / 2, PX / 2, PX / 2 - 3, 0, Math.PI * 2);
    x.fillStyle = fill; x.fill(); x.lineWidth = 5; x.strokeStyle = edge; x.stroke();
    if (img) x.drawImage(img, PX * .22, PX * .22, PX * .56, PX * .56);
    disc.set(key, c);
  };
  await Promise.all(KINDS.map(async (k) => {
    const [g, tick] = await Promise.all([glyph(k.icon, INK), glyph(TICK, k.c)]);
    stamp(k.k, k.c, INK, g); stamp(`${k.k}:done`, INK, k.c, tick);
  }));
  return {
    paint(c, x, y, r, kind, done) {
      if (r >= 9) { const s = disc.get(done ? `${kind}:done` : kind); if (s) c.drawImage(s, x - r, y - r, r * 2, r * 2); return; }
      c.globalAlpha = done ? .3 : 1;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = colour.get(kind) ?? "#fff"; c.fill(); c.lineWidth = 1; c.strokeStyle = "rgba(14,12,18,.7)"; c.stroke();
      c.globalAlpha = 1;
    },
  };
}
