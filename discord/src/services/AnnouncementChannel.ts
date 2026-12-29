import { Client, TextChannel } from 'discord.js';
import { config } from '../config';

/**
 * Where the bot speaks to the whole server.
 *
 * The Sunday recap, `/admin announce` and `/admin event` ask. RECAP_CHANNEL_ID names the channel; without it
 * the bot looks for one by name.
 *
 * The id is fetched as well as read from the cache, because a cache miss on a
 * fresh connection used to make the recap silently do nothing — including the
 * weekly reset that happens only once it has posted.
 */
export async function announcementChannel(client: Client): Promise<TextChannel | null> {
    if (config.recapChannelId) {
        const fetched = client.channels.cache.get(config.recapChannelId)
            ?? await client.channels.fetch(config.recapChannelId).catch(() => null);

        if (fetched?.isTextBased()) return fetched as TextChannel;

        // A configured id that does not resolve is a mistake worth seeing.
        // Falling through to a channel called "general" would hide it.
        console.error(`❌ [announcements] RECAP_CHANNEL_ID ${config.recapChannelId} is not a text channel this bot can see`);

        return null;
    }

    const guild = client.guilds.cache.first();
    if (!guild) return null;

    // In this order, not whichever the cache happens to hold first.
    for (const name of ['announcements', 'general', 'news']) {
        const found = guild.channels.cache.find(c => c.isTextBased() && c.name === name);
        if (found) return found as TextChannel;
    }

    return null;
}
