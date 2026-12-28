import { api } from '@/lib/api';

/**
 * The Feed, which is not the news list.
 *
 * The app's Feed tab read `/news` and called it "Everything" — so reviews,
 * hardware and guides never appeared in it, and the tab's own heading was
 * wrong. The site's `/latest` is a different thing entirely: one mixed stream
 * with its own endpoint and its own item shape:
 *
 *   /feed/latest?page&limit[&type]   200, public
 *
 * The item is not an `Article`. It carries `section` (which of the four this
 * is), an absolute `url` and a `kind`.
 */
export interface FeedItem {
    id: string;
    kind: 'article' | 'guide';
    section: 'news' | 'reviews' | 'tech' | 'guides';
    slug: string;
    url: string;
    title: string;
    excerpt: string | null;
    featured_image_url: string | null;
    published_at: string | null;
    views: number;
    review_score: number | string | null;
    category: { name: string; slug: string } | null;
    author: { username: string; name: string; avatar: string | null } | null;
}

export interface FeedPage {
    items: FeedItem[];
    meta: { current_page: number; last_page: number; total: number };
}

export const FEED_SECTIONS = [
    { id: 'all', label: 'Everything' },
    { id: 'news', label: 'News' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'tech', label: 'Tech' },
    { id: 'guides', label: 'Guides' },
] as const;

/** What the badge on the cover says, singular — it labels one piece. */
export const SECTION_LABEL: Record<FeedItem['section'], string> = {
    news: 'News',
    reviews: 'Review',
    tech: 'Tech',
    guides: 'Guide',
};

const LIMIT = 20;

export function getFeed(section: string, page = 1, signal?: AbortSignal): Promise<FeedPage> {
    const query = new URLSearchParams({ page: String(page), limit: String(LIMIT) });

    if (section !== 'all') { query.set('type', section); }

    return api<FeedPage>(`/feed/latest?${query}`, { auth: false, signal });
}

/**
 * Where a feed item opens.
 *
 * The server sends a web path — `/news/slug`, `/reviews/slug`, `/guides/slug`.
 * Every one of the four is an article and the app draws all four on the same
 * screen, so the section in the URL is decoration here; the slug is the part
 * that matters.
 */
export function routeForItem(item: FeedItem): string {
    return `/news/${item.slug}`;
}
