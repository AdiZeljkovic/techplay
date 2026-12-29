<?php

namespace App\Console\Commands;

use App\Jobs\SubmitIndexNow;
use App\Models\Game;
use App\Models\SiteSetting;
use Illuminate\Console\Command;

/**
 * Tell Bing about the games that are new, once a day.
 *
 * Bing sends more readers than Google does (1,267 of 2,791 search visits in the
 * second half of December 2026) and nearly all of them land on a game that is
 * just out. IndexNow is how it learns of a page, and only an edit in the admin
 * ever sent one for a game: the aggregator and the enrichment jobs write
 * thousands a week and GameObserver stays silent for them on purpose, because
 * one request per game is a flood. One request a day with a list is not.
 *
 * New or still ahead, with a page a search engine may index, and touched since
 * the last time this ran. An old game whose rating moved is not news.
 */
class AnnounceGames extends Command
{
    /** As many addresses as one IndexNow request may carry. */
    private const BATCH = 10000;

    protected $signature = 'games:announce {--hours=25 : How far back to look} {--dry-run : Count them and send nothing}';

    protected $description = 'Announce new and upcoming games to search engines through IndexNow';

    public function handle(): int
    {
        $site = rtrim((string) config('app.site_url'), '/');

        $urls = Game::indexable()
            ->where('released', '>', now()->subDays(60))
            ->where('updated_at', '>=', now()->subHours((int) $this->option('hours')))
            ->orderByDesc('released')
            ->limit(self::BATCH)
            ->pluck('slug')
            ->map(fn (string $slug): string => "{$site}/games/{$slug}")
            ->all();

        if ($urls === []) {
            $this->info('No new games to announce.');

            return self::SUCCESS;
        }

        if ($this->option('dry-run') || ! SiteSetting::get('seo_indexnow_key')) {
            $this->info(count($urls).' games would be announced'.($this->option('dry-run') ? '.' : ', but there is no IndexNow key.'));

            return self::SUCCESS;
        }

        SubmitIndexNow::dispatch($urls);
        $this->info(count($urls).' games announced.');

        return self::SUCCESS;
    }
}
