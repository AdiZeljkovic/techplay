/** Anything the site publishes and the bot might mention. */
export interface Announceable {
    id: number;
    slug: string;
    published_at?: string | null;
}

/** Older than this and it is not news, whatever the bot has or has not seen. */
const FRESH_FOR_MS = 48 * 60 * 60 * 1000;

/** Far more than any list the API returns. */
const REMEMBER = 300;

/**
 * Which pieces of one section have been announced, by name.
 *
 * ── The bug this replaces ────────────────────────────────────────────
 *
 * It used to be a single number, the highest id seen, and anything at or below
 * it counted as announced. An id is given out when a draft is created, not
 * when it is published. So a piece started on Monday and published on
 * Wednesday, after a newer draft had gone out on Tuesday, was "already
 * announced" and Discord never heard of it — from the push or from the poll.
 *
 * Guides had it worse: they live in a table of their own, with ids of their
 * own, while an article filed under a guide category carries an article's id.
 * One such article would have silenced every guide after it.
 *
 * The slug is the one name both have. A slug is remembered once, so a piece
 * taken down and put back is not announced again, and one that is genuinely
 * old is remembered without a word.
 */
export class Announced {
    private slugs: string[];

    /** The old watermark, until the first list has been measured against it. */
    private floor: number | null;

    /** False until there is something to compare with; nothing is announced before that. */
    public armed: boolean;

    constructor(saved?: string[] | number | null) {
        this.slugs = Array.isArray(saved) ? saved.filter(s => typeof s === 'string') : [];
        this.floor = typeof saved === 'number' && saved > 0 ? saved : null;
        this.armed = Array.isArray(saved);
    }

    public has(slug: string): boolean {
        return this.slugs.includes(slug);
    }

    public remember(slug: string): void {
        if (this.has(slug)) return;
        this.slugs.push(slug);
        if (this.slugs.length > REMEMBER) this.slugs.splice(0, this.slugs.length - REMEMBER);
    }

    /** For a post that did not go through: the next poll tries again. */
    public forget(slug: string): void {
        this.slugs = this.slugs.filter(s => s !== slug);
    }

    /**
     * The first look at a section. What is already up is old news — except
     * what the previous version's number says it had not reached yet.
     */
    public arm(items: Announceable[]): void {
        if (this.armed) return;

        for (const item of items) {
            if (this.floor === null || item.id <= this.floor) this.remember(item.slug);
        }

        this.floor = null;
        this.armed = true;
    }

    /** What nobody has been told about, oldest first. Anything stale is remembered silently. */
    public fresh<T extends Announceable>(items: T[], now = Date.now()): T[] {
        const unseen = items.filter(i => !this.has(i.slug));

        for (const item of unseen) {
            if (!this.isFresh(item, now)) this.remember(item.slug);
        }

        return unseen.filter(i => this.isFresh(i, now)).sort((a, b) => this.time(a) - this.time(b));
    }

    public isFresh(item: Announceable, now = Date.now()): boolean {
        const at = this.time(item);

        // No date is not the same as an old one.
        return at === 0 || now - at < FRESH_FOR_MS;
    }

    public toJSON(): string[] {
        return this.slugs;
    }

    private time(item: Announceable): number {
        const at = item.published_at ? Date.parse(item.published_at) : NaN;

        return Number.isNaN(at) ? 0 : at;
    }
}
