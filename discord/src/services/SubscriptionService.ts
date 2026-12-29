import { Client, User } from 'discord.js';
import { ApiService } from './ApiService';
import { Announced } from './Announced';
import { BuffyService } from './BuffyService';
import { StateFile } from './StateFile';
import { SITE } from '../text';

export type SubscriptionType = 'news' | 'giveaway';

/**
 * Manages user subscriptions for news and giveaway notifications.
 * Sends DMs when new content is detected.
 */
export class SubscriptionService {
    private static instance: SubscriptionService;
    private client: Client;
    private api: ApiService;
    private buffy: BuffyService;

    // A copy of the backend's list, refreshed on every pass.
    private subscriptions: Map<string, Set<SubscriptionType>> = new Map();

    /*
     * What the subscribers have been told, by name and on disk.
     *
     * This compared the first row with the last one it had seen, and "is a
     * different row" is not "is new": a giveaway that ended put an older one on
     * top, and an article taken down did the same, so everybody was sent a
     * message about something they had already heard. Nothing survived a
     * restart either, so whatever went out during one was never sent.
     */
    private readonly state = new StateFile<Record<string, string[]>>('subscription');
    private readonly told: Record<SubscriptionType, Announced>;

    private constructor(client: Client) {
        this.client = client;
        this.api = ApiService.getInstance();
        this.buffy = BuffyService.getInstance();

        const saved = this.state.read();
        this.told = { news: new Announced(saved?.news), giveaway: new Announced(saved?.giveaway) };
    }

    public static getInstance(client?: Client): SubscriptionService {
        if (!SubscriptionService.instance && client) {
            SubscriptionService.instance = new SubscriptionService(client);
        }
        return SubscriptionService.instance;
    }

    public async start() {
        await this.checkForNewContent();

        // Every 5 minutes
        setInterval(() => this.checkForNewContent(), 5 * 60 * 1000);

        console.log('📬 Subscription Service started');
    }

    /**
     * Load subscriptions from backend
     */
    private async loadSubscriptions() {
        try {
            const subs = await this.api.getSubscriptions();
            if (subs) {
                this.subscriptions.clear();
                for (const sub of subs) {
                    if (!this.subscriptions.has(sub.discord_id)) {
                        this.subscriptions.set(sub.discord_id, new Set());
                    }
                    this.subscriptions.get(sub.discord_id)!.add(sub.type as SubscriptionType);
                }
                console.log(`📬 Loaded ${subs.length} subscriptions`);
            }
        } catch (error) {
            console.error('Failed to load subscriptions:', error);
        }
    }

    /**
     * Turn one kind of notification on or off. False when the site did not
     * take it: the switch is only moved once it is saved, because a message
     * saying "enabled" that the next restart forgets is a promise broken later.
     */
    public async set(discordId: string, type: SubscriptionType, on: boolean): Promise<boolean> {
        const saved = on ? await this.api.subscribe(discordId, type) : await this.api.unsubscribe(discordId, type);

        if (!saved) return false;

        const types = this.subscriptions.get(discordId) ?? new Set<SubscriptionType>();
        if (on) types.add(type); else types.delete(type);
        this.subscriptions.set(discordId, types);

        return true;
    }

    /**
     * Check if user is subscribed to a type
     */
    public isSubscribed(discordId: string, type: SubscriptionType): boolean {
        return this.subscriptions.has(discordId) && this.subscriptions.get(discordId)!.has(type);
    }

    /**
     * Get all subscription types for a user
     */
    public getUserSubscriptions(discordId: string): SubscriptionType[] {
        if (!this.subscriptions.has(discordId)) {
            return [];
        }
        return Array.from(this.subscriptions.get(discordId)!);
    }

    /** One pass: who wants to hear, then what there is to tell them. */
    private async checkForNewContent() {
        await this.loadSubscriptions();

        await this.check('news', await this.api.getFeed('news'), n => ({
            title: n.title,
            excerpt: n.excerpt,
            url: `${SITE}/news/${n.slug}`,
        }));

        await this.check('giveaway', await this.api.getRunningGiveaways(), g => ({
            title: g.title,
            endDate: g.timing?.ends_at,
            url: `${SITE}/giveaway/${g.slug}`,
        }));

        this.state.write({
            ...(this.told.news.armed ? { news: this.told.news.toJSON() } : {}),
            ...(this.told.giveaway.armed ? { giveaway: this.told.giveaway.toJSON() } : {}),
        });
    }

    private async check<T extends { id: number; slug: string }>(type: SubscriptionType, items: T[] | null, about: (item: T) => any) {
        // The site did not answer; the next pass asks again.
        if (items === null) return;

        const told = this.told[type];
        told.arm(items);

        for (const item of told.fresh(items)) {
            told.remember(item.slug);
            await this.notifySubscribers(type, about(item));
        }
    }

    /**
     * Send DM notifications to all subscribers of a type
     */
    private async notifySubscribers(type: SubscriptionType, content: any) {
        const subscribers = this.getSubscribersForType(type);
        console.log(`📬 Notifying ${subscribers.length} ${type} subscribers`);

        for (const discordId of subscribers) {
            try {
                const user = await this.client.users.fetch(discordId);
                if (user) {
                    const embed = type === 'news'
                        ? this.buffy.createNewsNotificationEmbed(content.title, content.excerpt, content.url)
                        : this.buffy.createGiveawayNotificationEmbed(content.title, content.endDate, content.url);

                    await user.send({ embeds: [embed] });
                }
            } catch (error) {
                // User might have DMs disabled or left the server
                console.warn(`Could not DM user ${discordId}:`, error instanceof Error ? error.message : error);
            }
        }
    }

    /**
     * Get all Discord IDs subscribed to a type
     */
    private getSubscribersForType(type: SubscriptionType): string[] {
        const subscribers: string[] = [];
        for (const [discordId, types] of this.subscriptions.entries()) {
            if (types.has(type)) {
                subscribers.push(discordId);
            }
        }
        return subscribers;
    }
}
