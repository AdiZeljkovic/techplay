/** The site, as members reach it. */
export const SITE = 'https://techplay.gg';

/** Discord refuses a message over its limits outright, so nothing is sent unmeasured. */
export function clip(text: string | null | undefined, max: number): string {
    const clean = (text ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

    return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** A moment, shown to each reader in their own timezone: "in 3 days". */
export function until(iso: string | null | undefined): string | null {
    const at = iso ? Date.parse(iso) : NaN;

    return Number.isNaN(at) ? null : `<t:${Math.floor(at / 1000)}:R>`;
}
