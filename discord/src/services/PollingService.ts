import { Client, TextChannel, EmbedBuilder } from 'discord.js';
import { ApiService, FeedName, NewsItem } from './ApiService';
import { Announced } from './Announced';
import { StateFile } from './StateFile';
import { config } from '../config';
import { clip, SITE } from '../text';

interface FeedTracker {
    type: FeedName;
    urlPrefix: string;
    emoji: string;
    label: string;
    color: number;
}

export class PollingService {
    private client: Client;
    private api: ApiService;
    /** The old format was one number per feed; Announced still reads it. */
    private readonly state = new StateFile<Record<string, string[] | number>>('poll');
    private readonly announced = new Map<FeedName, Announced>();
    private checkInterval: NodeJS.Timeout | null = null;

    // Target channel name
    private readonly CHANNEL_NAME = 'latest-news';

    private feeds: FeedTracker[] = [
        {
            type: 'news',
            urlPrefix: '/news/',
            emoji: '🚨',
            label: 'Breaking News',
            color: 0x3498db,
        },
        {
            type: 'reviews',
            urlPrefix: '/reviews/',
            emoji: '⭐',
            label: 'New Review',
            color: 0x9b59b6,
        },
        {
            type: 'guides',
            urlPrefix: '/guides/',
            emoji: '📖',
            label: 'New Guide',
            color: 0x2ecc71,
        },
        {
            type: 'tech',
            urlPrefix: '/hardware/',
            emoji: '🔧',
            label: 'Tech & Hardware',
            color: 0xe67e22,
        },
    ];

    constructor(client: Client) {
        this.client = client;
        this.api = ApiService.getInstance();
    }

    public async start() {
        if (this.checkInterval) return;

        console.log('🔄 Polling Service Started (news, reviews, guides, tech → #latest-news)');

        const saved = this.state.read() ?? {};
        for (const feed of this.feeds) this.announced.set(feed.type, new Announced(saved[feed.type]));

        // The first look also catches up: whatever went out while the bot was
        // restarting is announced now rather than lost.
        await this.checkAllFeeds();

        this.checkInterval = setInterval(() => this.checkAllFeeds(), config.checkInterval);
    }

    /**
     * Announce one item the moment the site publishes it.
     *
     * The poll below is the fallback, not the mechanism: the site knows exactly
     * when a piece goes out, so it says so. Either way it is remembered by
     * name, so the two never post the same piece twice.
     *
     * "known" is a normal answer: a piece put back up after an edit, or an old
     * one published again.
     */
    public async announce(type: string, item: NewsItem): Promise<'posted' | 'known' | 'failed'> {
        const feed = this.feeds.find(f => f.type === type);
        const seen = feed && this.announced.get(feed.type);

        if (!feed || !seen) {
            console.warn(`⚠️ [PollingService] no feed named "${type}"`);
            return 'failed';
        }

        if (seen.has(item.slug)) return 'known';

        if (!seen.isFresh(item)) {
            seen.remember(item.slug);
            this.save();
            return 'known';
        }

        return (await this.post(item, feed, seen)) ? 'posted' : 'failed';
    }

    private async checkAllFeeds() {
        for (const feed of this.feeds) {
            try {
                await this.checkFeed(feed);
            } catch (error) {
                console.error(`❌ [PollingService] ${feed.type}:`, error instanceof Error ? error.message : error);
            }
        }
    }

    private async checkFeed(feed: FeedTracker) {
        const items = await this.api.getFeed(feed.type);
        const seen = this.announced.get(feed.type);

        // The site did not answer. The next poll is the retry.
        if (items === null || !seen) return;

        if (!seen.armed) {
            seen.arm(items);
            this.save();
        }

        const fresh = seen.fresh(items);

        for (const item of fresh) {
            // One that will not post stops here, so the order holds and the
            // next poll picks up where this one ended.
            if (!(await this.post(item, feed, seen))) break;
        }

        this.save();
    }

    /** Remembered before it is sent, so a push and a poll in the same second cannot both send it. */
    private async post(item: NewsItem, feed: FeedTracker, seen: Announced): Promise<boolean> {
        seen.remember(item.slug);

        try {
            if (await this.postToChannel(item, feed)) {
                this.save();
                return true;
            }
        } catch (error) {
            console.error(`❌ [PollingService] could not post "${item.title}":`, error instanceof Error ? error.message : error);
        }

        seen.forget(item.slug);

        return false;
    }

    private save(): void {
        const state: Record<string, string[]> = {};
        // A feed the site has not answered for yet keeps what is on disk.
        const before = this.state.read() ?? {};

        for (const [type, seen] of this.announced) {
            state[type] = seen.armed ? seen.toJSON() : before[type] as string[];
        }

        this.state.write(state);
    }

    private async postToChannel(item: NewsItem, feed: FeedTracker): Promise<boolean> {
        // Prefer channel ID from env (reliable), fallback to name search
        const channelId = process.env.LATEST_NEWS_CHANNEL_ID;
        let channel: TextChannel | undefined;

        if (channelId) {
            const fetched = this.client.channels.cache.get(channelId)
                ?? await this.client.channels.fetch(channelId).catch(() => null);
            if (fetched?.isTextBased()) channel = fetched as TextChannel;
        }

        if (!channel) {
            channel = this.client.channels.cache.find(
                c => c.isTextBased() && (c as TextChannel).name === this.CHANNEL_NAME
            ) as TextChannel;
        }

        if (!channel) {
            console.error(`❌ [PollingService] Channel #${this.CHANNEL_NAME} not found — set LATEST_NEWS_CHANNEL_ID in .env or check bot permissions`);
            return false;
        }

        const embed = new EmbedBuilder()
            .setTitle(`${feed.emoji} ${feed.label}`)
            .setDescription(`**${clip(item.title, 300)}**\n${clip(item.excerpt, 600)}`)
            .setURL(`${SITE}${feed.urlPrefix}${item.slug}`)
            .setColor(feed.color)
            .setFooter({ text: `TechPlay.gg • ${feed.type.charAt(0).toUpperCase() + feed.type.slice(1)}` })
            .setTimestamp();

        // Discord takes a full address or refuses the whole message.
        if (item.featured_image_url && /^https?:\/\//.test(item.featured_image_url)) {
            embed.setImage(item.featured_image_url);
        }

        await channel.send({ embeds: [embed] });
        console.log(`✅ [PollingService] Posted "${item.title}" to #${this.CHANNEL_NAME}`);

        return true;
    }
}
