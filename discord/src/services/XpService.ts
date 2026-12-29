import { Client, Events, Message, TextChannel } from 'discord.js';
import { ApiService } from './ApiService';
import { BuffyService } from './BuffyService';
import { LinkService } from './LinkService';
import { StateFile } from './StateFile';
import { violatesFilter } from '../handlers/events';

export class XpService {
    private static instance: XpService;
    private client: Client;
    private api: ApiService;
    private buffy: BuffyService;
    private cooldowns: Set<string> = new Set();
    /*
     * On disk as well as in memory. It lived only in memory, so every restart
     * started the week again and "Member of the Week" was whoever talked most
     * since the last deploy.
     */
    private readonly state = new StateFile<Record<string, { name: string, xp: number, messages: number }>>('weekly');
    private weeklyActivity: Map<string, { name: string, xp: number, messages: number }> = new Map(Object.entries(this.state.read() ?? {}));

    // Configuration
    private readonly XP_PER_MESSAGE = 15;
    private readonly COOLDOWN_SECONDS = 60;

    private constructor(client: Client) {
        this.client = client;
        this.api = ApiService.getInstance();
        this.buffy = BuffyService.getInstance();
    }

    public static getInstance(client?: Client): XpService {
        if (!XpService.instance && client) {
            XpService.instance = new XpService(client);
        }
        return XpService.instance;
    }

    public async start() {
        this.client.on(Events.MessageCreate, async (message: Message) => {
            await this.handleMessage(message);
        });

        console.log('⭐ XP Service started - tracking activity');
    }

    private async handleMessage(message: Message) {
        if (message.author.bot) return;
        if (!message.guild) return;

        // Moderation and XP are separate listeners on the same event, so a
        // message that was about to be deleted for a slur still earned its
        // author fifteen points on the way out. Asking the filter the same
        // question keeps the two from disagreeing without coupling them.
        if (violatesFilter(message.content)) return;

        if (this.cooldowns.has(message.author.id)) {
            return;
        }

        this.cooldowns.add(message.author.id);
        setTimeout(() => this.cooldowns.delete(message.author.id), this.COOLDOWN_SECONDS * 1000);

        const xpResponse = await this.api.addXp(message.author.id, this.XP_PER_MESSAGE);

        if (xpResponse) {
            // What the backend actually paid, not what was asked for. The daily
            // cap moves it, so counting a flat 15
            // credited "Member of the Week" with XP nobody was given — and it
            // overstated most on the members who talk the most, because they are
            // the ones who spend the second half of the day capped at nothing.
            const awarded = typeof xpResponse.xp_awarded === 'number' ? xpResponse.xp_awarded : 0;

            const current = this.weeklyActivity.get(message.author.id) || { name: message.author.username, xp: 0, messages: 0 };
            this.weeklyActivity.set(message.author.id, {
                name: message.author.username,
                xp: current.xp + awarded,
                messages: current.messages + 1
            });
            this.state.write(Object.fromEntries(this.weeklyActivity));

            const channel = message.channel as TextChannel;

            // Announce rank up with Buffy embed
            if (xpResponse.rank_up) {
                const embed = this.buffy.createLevelUpEmbed(
                    message.author.username,
                    xpResponse.new_rank,
                    xpResponse.new_xp || 0
                );
                channel.send({ embeds: [embed] }).catch(() => { /* a channel it may not write in */ });

                // The role is the same news as the message above it.
                if (message.member) await new LinkService().alignRole(message.member, xpResponse.new_rank);
            }

            // Announce achievements with Buffy embed
            if (xpResponse.achievements_unlocked && xpResponse.achievements_unlocked.length > 0) {
                for (const achievement of xpResponse.achievements_unlocked) {
                    const embed = this.buffy.createAchievementEmbed(
                        message.author.username,
                        achievement.name,
                        achievement.description || ''
                    );
                    channel.send({ embeds: [embed] });
                }
            }
        }
    }

    public getTopWeeklyUser() {
        let topUser: { id: string, name: string, xp: number, messages: number } | null = null;

        for (const [id, data] of this.weeklyActivity.entries()) {
            // Messages break the tie: everyone who reached the daily cap sits on
            // the same XP, and on a quiet week that is everyone on zero.
            const better = !topUser
                || data.xp > topUser.xp
                || (data.xp === topUser.xp && data.messages > topUser.messages);

            if (better) {
                topUser = { id, ...data };
            }
        }

        return topUser;
    }

    /**
     * Messages that earned an XP attempt — linked members, past the cooldown.
     *
     * This used to divide the tracked XP by 15 to arrive back at a count, which
     * only held while that XP was itself a flat 15 a message.
     */
    public getWeeklyMessageCount(): number {
        let total = 0;
        for (const data of this.weeklyActivity.values()) {
            total += data.messages;
        }
        return total;
    }

    public resetWeeklyActivity() {
        this.weeklyActivity.clear();
        this.state.write({});
    }
}
