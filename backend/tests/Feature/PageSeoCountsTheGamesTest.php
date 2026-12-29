<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\PageSeo;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

/** The number of games in a search description is counted, never typed. */
class PageSeoCountsTheGamesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_the_placeholder_is_printed_as_the_count(): void
    {
        Game::create(['slug' => 'one', 'name' => 'One']);
        Game::create(['slug' => 'two', 'name' => 'Two']);
        PageSeo::create(['page_path' => '/games-test', 'page_name' => 'Games', 'meta_title' => 'Search {games} titles', 'meta_description' => 'All {games} of them.']);

        $this->getJson('/api/v1/page-seo/games-test')
            ->assertOk()
            ->assertJsonPath('meta_title', 'Search 2 titles')
            ->assertJsonPath('meta_description', 'All 2 of them.');

        // The editor still sees the placeholder.
        $this->assertSame('Search {games} titles', PageSeo::getForPath('/games-test')->meta_title);
    }

    public function test_a_large_count_is_rounded_down(): void
    {
        Cache::shouldReceive('flexible')->andReturn(341030);

        $this->assertSame('341,000+', PageSeo::gamesInWords());
    }

    public function test_the_migration_replaces_the_typed_figure_however_it_was_put(): void
    {
        $page = PageSeo::create(['page_path' => '/old-figure', 'page_name' => 'Old', 'meta_title' => 'Search 140,000+ Titles', 'meta_description' => 'A database with over 140,000 titles.']);

        (require database_path('migrations/2026_12_29_181000_page_seo_counts_the_games_itself.php'))->up();

        $this->assertSame('Search {games} Titles', $page->fresh()->meta_title);
        $this->assertSame('A database with {games} titles.', $page->fresh()->meta_description);
    }
}
