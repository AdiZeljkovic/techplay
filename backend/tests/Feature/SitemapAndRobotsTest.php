<?php

namespace Tests\Feature;

use App\Jobs\SubmitIndexNow;
use App\Models\Article;
use App\Models\Category;
use App\Models\Game;
use App\Models\GameList;
use App\Models\Guide;
use App\Models\SiteSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/**
 * The two files a search engine reads before it reads anything else.
 *
 * Both were wrong on 17 Aug 2026, and both had been wrong quietly:
 *
 *   - robots.txt announced `Sitemap: https://api-beta.techplay.gg/sitemap.xml`.
 *     That is the API's hostname. A crawler following it lands on a different
 *     host whose index points back at techplay.gg, and a sitemap listing URLs
 *     on a host other than its own is refused unless the two are verified as
 *     one property. One env fallback was very likely costing the entire
 *     166,000-URL sitemap.
 *
 *   - The category sitemap emitted /tech/benchmarks, /tech/guides,
 *     /tech/reviews and /tech/news. The section moved to /hardware; all four
 *     answered 404 in production.
 *
 * Neither failure is visible from the site, which is why they lasted. These
 * tests are the visibility.
 *
 * The comma-separated FRONTEND_URL case is covered in ConfigDisciplineTest,
 * against the real configured value — in development it genuinely holds three
 * origins, so that assertion has something to bite on. Re-testing it here would
 * mean re-evaluating a copy of the config expression, which proves nothing.
 */
class SitemapAndRobotsTest extends TestCase
{
    use RefreshDatabase;

    public function test_robots_announces_the_sitemap_on_the_sites_own_host(): void
    {
        config(['app.site_url' => 'https://techplay.gg', 'app.url' => 'https://api-beta.techplay.gg']);

        $body = $this->get('/robots.txt')->assertOk()->getContent();

        $this->assertStringContainsString('Sitemap: https://techplay.gg/sitemap.xml', $body);
        $this->assertStringNotContainsString('api-beta', $body);
    }

    /**
     * A stored line is the one that would survive the fix, so it is replaced
     * rather than left alone.
     */
    public function test_a_stored_sitemap_line_is_replaced_not_kept(): void
    {
        config(['app.site_url' => 'https://techplay.gg']);

        SiteSetting::updateOrCreate(['key' => 'seo_robots_txt_content'], [
            'value' => "User-agent: *\nAllow: /\n\nSitemap: https://api-beta.techplay.gg/sitemap.xml",
        ]);

        $body = $this->get('/robots.txt')->assertOk()->getContent();

        $this->assertSame(1, substr_count($body, 'Sitemap:'));
        $this->assertStringContainsString('Sitemap: https://techplay.gg/sitemap.xml', $body);
        $this->assertStringNotContainsString('api-beta', $body);
    }

    /**
     * Seeds one published article into a category so it has something to be
     * about.
     *
     * The DB slug is not the URL segment: /hardware/news is `tech-tech-news`,
     * because the section prefix is `tech` and the category is called
     * `tech-news`. Reading that wrong makes a category with 39 articles look
     * empty.
     */
    private function articleIn(string $dbSlug, string $type): void
    {
        $category = Category::firstOrCreate(
            ['slug' => $dbSlug],
            ['name' => $dbSlug, 'type' => $type],
        );

        Article::create([
            'title' => "Something in {$dbSlug}",
            'slug' => "something-in-{$dbSlug}",
            'status' => 'published',
            'published_at' => now()->subHour(),
            'category_id' => $category->id,
            'author_id' => User::factory()->create()->id,
            'content' => '<p>Body enough to be a story.</p>',
        ]);
    }

    public function test_the_category_sitemap_points_at_hardware_not_tech(): void
    {
        foreach (['tech-reviews', 'tech-benchmarks', 'tech-guides', 'tech-tech-news'] as $dbSlug) {
            $this->articleIn($dbSlug, 'tech');
        }

        $body = $this->get('/sitemap-categories.xml')->assertOk()->getContent();

        foreach (['reviews', 'benchmarks', 'guides', 'news'] as $slug) {
            $this->assertStringContainsString("/hardware/{$slug}", $body);
        }

        $this->assertStringNotContainsString('/tech/', $body);
    }

    /**
     * An archive with nothing in it is not worth submitting.
     *
     * /reviews/retro, /hardware/benchmarks and /hardware/guides were all in
     * this file with zero articles behind them, and their pages answer
     * noindex — so the sitemap was asking Google to fetch three URLs that turn
     * it away on arrival. Counted rather than listed, so a category that fills
     * up comes back on the next generation without anybody remembering it.
     */
    public function test_an_empty_category_is_not_submitted(): void
    {
        $this->articleIn('news-gaming', 'news');

        $body = $this->get('/sitemap-categories.xml')->assertOk()->getContent();

        $this->assertStringContainsString('/news/gaming', $body);
        $this->assertStringNotContainsString('/news/consoles', $body);
        $this->assertStringNotContainsString('/reviews/retro', $body);
    }

    /** The menu links to a level that holds a guide, so the sitemap names it, and no other. */
    public function test_a_guide_level_is_submitted_once_it_holds_a_guide(): void
    {
        Guide::create([
            'title' => 'First steps',
            'slug' => 'first-steps',
            'excerpt' => 'x',
            'content' => 'y',
            'difficulty' => 'beginner',
            'status' => 'published',
            'published_at' => now(),
            'author_id' => User::factory()->create()->id,
        ]);

        $body = $this->get('/sitemap-categories.xml')->assertOk()->getContent();

        $this->assertStringContainsString('/guides/beginner</loc>', $body);
        $this->assertStringNotContainsString('/guides/advanced', $body);
    }

    /** The menu once led readers and crawlers to empty archives that answer noindex. */
    public function test_the_menu_names_only_categories_that_hold_a_story(): void
    {
        $root = Category::firstOrCreate(['slug' => 'news'], ['name' => 'News', 'type' => 'news']);
        $this->articleIn('news-gaming', 'news');
        Category::where('slug', 'news-gaming')->update(['parent_id' => $root->id]);
        Category::updateOrCreate(['slug' => 'news-consoles'], ['name' => 'Consoles', 'type' => 'news', 'parent_id' => $root->id]);
        Cache::forget('navigation.tree');

        $this->assertSame(['/news/gaming'], array_column($this->getJson('/api/v1/navigation/tree')->assertOk()->json('news'), 'href'));
    }

    /** /reviews/latest is /reviews under a second address, and says so in its canonical. */
    public function test_reviews_latest_is_not_submitted_beside_the_section_it_repeats(): void
    {
        $this->articleIn('reviews-aaa-titles', 'reviews');

        $body = $this->get('/sitemap-categories.xml')->assertOk()->getContent();

        $this->assertStringContainsString('/reviews/aaa-titles', $body);
        $this->assertStringNotContainsString('/reviews/latest', $body);
    }

    /** A crawler obeys only the group that names it, so a group of its own must repeat every rule or not exist. */
    public function test_no_search_engine_has_a_group_that_drops_the_common_rules(): void
    {
        $body = $this->get('/robots.txt')->assertOk()->getContent();

        $this->assertStringContainsString('Disallow: /api/', $body);
        $this->assertStringContainsString('Disallow: /consent', $body);
        $this->assertStringNotContainsStringIgnoringCase('googlebot', $body);
        $this->assertStringNotContainsStringIgnoringCase('bingbot', $body);
        // Their noindex has to be readable.
        $this->assertStringNotContainsString('/login', $body);
    }

    /** The index claims a date only where something really changed on it. */
    public function test_the_index_makes_up_no_dates(): void
    {
        $this->articleIn('news-gaming', 'news');
        Article::query()->update(['published_at' => '2026-03-01 10:00:00']);

        $body = $this->get('/sitemap.xml')->assertOk()->getContent();

        $this->assertMatchesRegularExpression('~sitemap-articles\.xml</loc>\s*<lastmod>2026-03-01T~', $body);
        $this->assertMatchesRegularExpression('~sitemap-pages\.xml</loc>\s*</sitemap>~', $body);
        $this->assertMatchesRegularExpression('~sitemap-hub\.xml</loc>\s*</sitemap>~', $body);
    }

    /** The lists a reader starts from, and the people who write, are in the file of pages. */
    public function test_the_lists_and_the_authors_are_offered(): void
    {
        $category = Category::firstOrCreate(['slug' => 'news-gaming'], ['name' => 'Gaming', 'type' => 'news']);
        $writer = User::factory()->create(['username' => 'the-writer']);
        Role::findOrCreate('Journalist', 'web');
        $writer->assignRole('Journalist');
        Article::create(['title' => 'By a writer', 'slug' => 'by-a-writer', 'status' => 'published', 'published_at' => now()->subHour(), 'category_id' => $category->id, 'author_id' => $writer->id, 'content' => '<p>Body.</p>']);

        $body = $this->get('/sitemap-pages.xml')->assertOk()->getContent();

        foreach (['/studios', '/reader-reviews', '/author/the-writer'] as $path) {
            $this->assertStringContainsString("{$path}</loc>", $body);
        }
    }

    /** Six games, one for every way of being sought or not. */
    private function sixGames(): void
    {
        $told = str_repeat('A game about finding the way home. ', 8);
        $full = ['description' => $told, 'cover_url' => 'https://example.com/c.jpg', 'screenshots' => ['https://example.com/s.jpg'], 'developers' => ['Somebody'], 'platforms' => ['PC']];

        Game::create(['slug' => 'out-last-week', 'name' => 'Out last week', 'released' => now()->subWeek()] + $full);
        Game::create(['slug' => 'still-ahead', 'name' => 'Still ahead', 'released' => now()->addMonths(2)] + $full);
        Game::create(['slug' => 'new-without-a-picture', 'name' => 'New without a picture', 'released' => now()->subWeek(), 'screenshots' => []] + $full);
        Game::create(['slug' => 'old-and-quiet', 'name' => 'Old and quiet', 'released' => '1994-01-01'] + $full);
        // Known, so it stands with one short paragraph.
        Game::forceCreate(['slug' => 'old-and-played', 'name' => 'Old and played', 'released' => '2013-12-11', 'popularity' => 9999, 'description' => str_repeat('Wake up on a beach. ', 4)]);
        Game::create(['slug' => 'nobody-described-it', 'name' => 'Nobody described it', 'released' => now()->subWeek()]);
    }

    /** The games people look for have a file of their own, and a new one gets into it only with its record filled in. */
    public function test_the_games_people_look_for_now_have_their_own_file(): void
    {
        $this->sixGames();

        $body = $this->get('/sitemap-games-sought.xml')->assertOk()->getContent();

        foreach (['out-last-week', 'still-ahead', 'old-and-played'] as $slug) {
            $this->assertStringContainsString("/games/{$slug}<", $body);
        }
        foreach (['new-without-a-picture', 'old-and-quiet', 'nobody-described-it'] as $slug) {
            $this->assertStringNotContainsString($slug, $body);
        }
    }

    /** Google is sent to no page that turns it away; Bing is offered all of them, in an index robots.txt does not name. */
    public function test_google_is_offered_the_sought_games_and_bing_all_of_them(): void
    {
        $this->sixGames();

        foreach (['/sitemap.xml', '/sitemap.xml?everything=1'] as $address) {
            $body = $this->get($address)->assertOk()->getContent();
            $this->assertStringContainsString('sitemap-games-sought.xml', $body);
            $this->assertStringNotContainsString('sitemap-games-1.xml', $body);
        }

        $this->assertStringContainsString('sitemap-games-1.xml', $this->get('/sitemap-all.xml')->assertOk()->getContent());
        $this->assertStringNotContainsString('sitemap-all', $this->get('/robots.txt')->getContent());

        $this->getJson('/api/v1/games/out-last-week')->assertOk()->assertJsonPath('for_google', true);
        $this->getJson('/api/v1/games/old-and-quiet')->assertOk()->assertJsonPath('for_google', false);
    }

    /** One word in config/seo.php lets the whole catalogue back in. */
    public function test_the_whole_catalogue_opens_with_one_setting(): void
    {
        config(['seo.google_games' => 'all']);
        $this->sixGames();

        $this->assertStringContainsString('sitemap-games-1.xml', $this->get('/sitemap.xml')->assertOk()->getContent());
        $this->getJson('/api/v1/games/old-and-quiet')->assertOk()->assertJsonPath('for_google', true);
        $this->getJson('/api/v1/games/nobody-described-it')->assertOk()->assertJsonPath('for_google', false);
    }

    /** Two pages that say the same thing are one page to Google, and it is told which. */
    public function test_a_page_that_repeats_another_is_not_offered(): void
    {
        $this->sixGames();
        $text = str_repeat('A tower defence with gems in it. ', 8);
        $full = ['description' => $text, 'cover_url' => 'https://example.com/c.jpg', 'screenshots' => ['https://example.com/s.jpg'], 'developers' => ['Somebody'], 'platforms' => ['PC'], 'released' => now()->subWeek()];

        // The imported record stays and the one a store brought gives way, though it came first.
        Game::create(['slug' => 'gem-tower-2', 'name' => 'Gem Tower (PC)', 'match_key' => 'gem tower'] + $full);
        Game::create(['slug' => 'gem-tower', 'name' => 'Gem Tower'] + $full);

        $this->artisan('games:mark-copies')->assertSuccessful();

        $body = $this->get('/sitemap-games-sought.xml')->assertOk()->getContent();
        $this->assertStringContainsString('/games/gem-tower<', $body);
        $this->assertStringNotContainsString('/games/gem-tower-2<', $body);
        $this->getJson('/api/v1/games/gem-tower')->assertOk()->assertJsonPath('for_google', true);
        $this->getJson('/api/v1/games/gem-tower-2')->assertOk()->assertJsonPath('for_google', false);
        $this->assertStringNotContainsString('/games/gem-tower-2<', $this->get('/sitemap-games-1.xml')->assertOk()->getContent());

        // Another studio's game with its own words: its own page again, with nobody asked.
        DB::table('games')->where('slug', 'gem-tower-2')->update(['description' => str_repeat('Six games in one box, with a map. ', 8)]);
        $this->artisan('games:mark-copies')->assertSuccessful();
        $this->getJson('/api/v1/games/gem-tower-2')->assertOk()->assertJsonPath('for_google', true);
    }

    /** The text alone does not make a copy, nor does the name alone. */
    public function test_two_different_games_are_never_taken_for_one(): void
    {
        $game = fn (string $slug, string $name, string $studio, string $day, array $more = []) => Game::forceCreate($more + [
            'slug' => $slug, 'name' => $name, 'developers' => [$studio], 'released' => $day, 'popularity' => 9999, 'description' => str_repeat("What {$slug} is about. ", 6),
        ]);
        $store = ['match_key' => 'x'];

        // The import knew only the year, the store knows the day. The trademark is not part of the name.
        $game('racer', 'Galactic Racer', 'Fuse Games', '2026-12-31', ['release_precision' => 'year']);
        $game('racer-2', 'Galactic Racer™', 'FUSE GAMES', '2026-10-06', $store);
        // Two people, one name, the same day.
        $game('reels', 'Rogue Reels', 'Delias Games', '2026-11-01', $store);
        $game('reels-2', 'Rogue Reels', 'Boril Todorov', '2026-11-01', $store);
        // The PlayStation game and the Game Boy one, both imported.
        $game('wizard', 'Wizard', 'KnowWonder', '2001-11-16');
        $game('wizard-2', 'Wizard', 'KnowWonder', '2001-11-16');
        // The remake.
        $game('village', 'Village', 'Capcom', '2005-01-11');
        $game('village-2', 'Village', 'Capcom', '2023-03-24', $store);
        // Twins with one text, and a prologue that borrowed the game's.
        $both = ['description' => str_repeat('A new region to walk through. ', 6)];
        $game('winds', 'Pocket Winds', 'Game Freak', '2027-11-01', $both);
        $game('waves', 'Pocket Waves', 'Game Freak', '2027-11-01', $both);
        $bus = ['description' => str_repeat('Run a bus terminal. ', 6)];
        $game('terminal-prologue', 'Terminal Prologue', 'Somebody', '2026-10-01', $bus);
        $game('terminal', 'Terminal', 'Somebody', '2026-12-01', $bus);

        $this->artisan('games:mark-copies')->assertSuccessful();

        $marked = Game::whereNotNull('copy_of')->orderBy('id')->get()->mapWithKeys(fn (Game $g) => [$g->slug => Game::whereKey($g->copy_of)->value('slug')])->all();
        $this->assertSame(['racer-2' => 'racer', 'terminal-prologue' => 'terminal'], $marked);
    }

    /** A rule that would close a tenth of the pages is a fault in the rule. */
    public function test_a_run_that_would_turn_away_too_many_writes_nothing(): void
    {
        foreach (range(1, 60) as $n) {
            Game::forceCreate(['slug' => "same-{$n}", 'name' => 'Same', 'released' => '2013-12-11', 'popularity' => 9999, 'description' => str_repeat('Coming soon to a store near you. ', 4)]);
        }

        $this->artisan('games:mark-copies')->assertFailed();

        $this->assertSame(0, Game::whereNotNull('copy_of')->count());
    }

    public function test_an_address_with_a_letter_outside_ascii_is_escaped(): void
    {
        Game::forceCreate(['slug' => 'metal-gear-solid-δ', 'name' => 'Metal Gear Solid Δ', 'released' => '2025-08-28', 'popularity' => 9999, 'description' => str_repeat('A snake in the grass. ', 4)]);

        $this->assertStringContainsString('/games/metal-gear-solid-%CE%B4<', $this->get('/sitemap-games-sought.xml')->assertOk()->getContent());
    }

    /** A removed account's list stays readable, but no search engine is sent to it. */
    public function test_the_list_of_a_removed_account_is_not_submitted(): void
    {
        $game = Game::create(['slug' => 'a-game', 'name' => 'A game']);

        foreach (['stays@example.com' => 'the-one-who-stayed', 'deleted_7@deleted.techplay.gg' => 'deleted_user_7'] as $email => $username) {
            $list = GameList::create(['user_id' => User::factory()->create(['email' => $email, 'username' => $username])->id, 'name' => 'Comfort games', 'slug' => 'comfort-games', 'is_public' => true, 'is_draft' => false]);
            $list->items()->create(['game_id' => $game->id, 'position' => 1]);
        }

        $body = $this->get('/sitemap-lists.xml')->assertOk()->getContent();

        $this->assertStringContainsString('/lists/the-one-who-stayed/comfort-games<', $body);
        $this->assertStringNotContainsString('deleted_user_7', $body);
    }

    public function test_new_games_are_announced_in_one_request(): void
    {
        Queue::fake();
        SiteSetting::set('seo_indexnow_key', 'tp00000000000000000000000000000000');
        $told = str_repeat('A game about finding the way home. ', 3);
        Game::create(['slug' => 'out-last-week', 'name' => 'Out last week', 'released' => now()->subWeek(), 'description' => $told]);
        Game::create(['slug' => 'still-ahead', 'name' => 'Still ahead', 'released' => now()->addMonths(2), 'description' => $told]);
        Game::create(['slug' => 'old-and-quiet', 'name' => 'Old and quiet', 'released' => '1994-01-01', 'description' => $told]);

        $this->artisan('games:announce')->assertSuccessful();

        Queue::assertPushed(SubmitIndexNow::class, fn (SubmitIndexNow $job) => count($job->urls) === 2 && str_ends_with($job->urls[1], '/games/out-last-week'));
    }

    /**
     * A sitemap must not invite a crawler to a page that turns it away.
     *
     * /giveaways answers `noindex, nofollow` and was the only one of the
     * forty-four URLs in sitemap-pages.xml that contradicted itself. Checked
     * against production, every other page there returns 200 and is
     * indexable.
     *
     * If the page is ever opened to search, remove its noindex first and add
     * the row back second, so there is never a window where the sitemap points
     * at a closed door.
     */
    public function test_a_noindexed_page_is_not_offered_in_the_sitemap(): void
    {
        $body = $this->get('/sitemap-pages.xml')->assertOk()->getContent();

        $this->assertStringNotContainsString('/giveaways', $body);
    }

    public function test_the_sitemap_index_lists_children_on_the_frontend_host(): void
    {
        config(['app.site_url' => 'https://techplay.gg']);

        $body = $this->get('/sitemap.xml')->assertOk()->getContent();

        // Every child has to sit on the same host as the URLs it contains,
        // or the index is as cross-domain as the robots line was.
        preg_match_all('/<loc>(.*?)<\/loc>/', $body, $matches);

        $this->assertNotEmpty($matches[1], 'the sitemap index listed nothing');

        foreach ($matches[1] as $loc) {
            $this->assertStringStartsWith('https://techplay.gg/', $loc, "child sitemap on the wrong host: {$loc}");
        }
    }

    /**
     * A page number past the catalogue is a page that does not exist.
     *
     * This returned "<urlset></urlset>" with a 200 for any number at all. It
     * went unnoticed because static files in public/ answered first — and the
     * moment those were pruned, the route began serving empty sitemaps for
     * pages 4 and 5, the very files the pruning had just removed. A crawler
     * holding an old URL would be told, with a 200, that it is still valid.
     */
    public function test_a_game_sitemap_page_past_the_catalogue_is_a_404(): void
    {
        $this->get('/sitemap-games-99.xml')->assertNotFound();
    }

    public function test_the_first_game_sitemap_page_still_answers(): void
    {
        $this->get('/sitemap-games-1.xml')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/xml');
    }

    /**
     * A publication date in the future is not a news item.
     *
     * The window here was "published in the last 48 hours", expressed with only
     * a lower bound — and "later than 48 hours ago" is permanently true of any
     * future date. So one article dated 14 Nov 2026, published in August with
     * what was almost certainly a mistyped month, became the sole and permanent
     * occupant of the news feed. Google News rejects a future publication date,
     * and it rejects the feed containing it.
     *
     * Scheduling on this site is `status = 'scheduled'`, which a command flips
     * over at the appointed time, so a *published* row dated ahead is a data
     * error and never a plan.
     */
    public function test_an_article_dated_in_the_future_stays_out_of_the_news_feed(): void
    {
        $category = Category::firstOrCreate(['slug' => 'news'], ['name' => 'News', 'type' => 'news']);
        $author = User::factory()->create();

        $fresh = Article::create([
            'title' => 'Published an hour ago',
            'slug' => 'published-an-hour-ago',
            'status' => 'published',
            'published_at' => now()->subHour(),
            'category_id' => $category->id,
            'author_id' => $author->id,
            'content' => '<p>Body enough to be a story.</p>',
        ]);

        Article::create([
            'title' => 'Dated three months out',
            'slug' => 'dated-three-months-out',
            'status' => 'published',
            'published_at' => now()->addMonths(3),
            'category_id' => $category->id,
            'author_id' => $author->id,
            'content' => '<p>Body enough to be a story.</p>',
        ]);

        $body = $this->get('/sitemap-news.xml')->assertOk()->getContent();

        $this->assertStringContainsString($fresh->slug, $body);
        $this->assertStringNotContainsString('dated-three-months-out', $body);
    }

    /**
     * The index must not advertise a news feed that the future-dated article
     * was the only reason to include.
     */
    public function test_the_index_does_not_list_a_news_feed_held_open_by_a_future_date(): void
    {
        $category = Category::firstOrCreate(['slug' => 'news'], ['name' => 'News', 'type' => 'news']);
        $author = User::factory()->create();

        Article::create([
            'title' => 'Dated three months out',
            'slug' => 'only-a-future-article',
            'status' => 'published',
            'published_at' => now()->addMonths(3),
            'category_id' => $category->id,
            'author_id' => $author->id,
            'content' => '<p>Body enough to be a story.</p>',
        ]);

        $body = $this->get('/sitemap.xml')->assertOk()->getContent();

        $this->assertStringNotContainsString('sitemap-news.xml', $body);
    }

    /** "Games coming out in March" is a search of its own, and an empty month is no answer to it. */
    public function test_a_month_with_dated_games_has_an_address_of_its_own(): void
    {
        $month = now()->startOfMonth()->addMonth();

        foreach (range(1, 5) as $i) {
            Game::create([
                'name' => "Dated {$i}", 'slug' => "dated-{$i}", 'match_key' => "dated-{$i}",
                'released' => $month->copy()->addDays($i)->toDateString(), 'videos' => ['https://youtu.be/aaaaaaaaaaa'],
            ]);
        }

        $body = $this->get('/sitemap-pages.xml')->assertOk()->getContent();

        $this->assertStringContainsString('/calendar/'.strtolower($month->format('F-Y')).'</loc>', $body);
        $this->assertStringNotContainsString('/calendar/'.strtolower($month->copy()->addMonth()->format('F-Y')).'</loc>', $body);
    }

    /** Five people's 9.99 is not a better game than four thousand people's 9.4. */
    public function test_the_top_rated_list_weighs_a_score_by_its_votes(): void
    {
        foreach ([['few', 9.99, 5], ['many', 9.4, 4000], ['good', 8.0, 4000], ['unrated', null, 0]] as [$slug, $rating, $votes]) {
            Game::create(['name' => $slug, 'slug' => $slug, 'rating' => $rating, 'ratings_count' => $votes, 'released' => '2020-01-01']);
        }

        $order = array_column($this->getJson('/api/v1/games?ordering=-rating')->assertOk()->json('results'), 'slug');

        $this->assertSame(['many', 'good', 'few', 'unrated'], $order);
    }
}
