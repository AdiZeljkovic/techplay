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

    /** December asks about next year; a typed year would be wrong on the first of January. */
    public function test_the_year_turns_a_month_early(): void
    {
        PageSeo::create(['page_path' => '/year-test', 'page_name' => 'Y', 'meta_title' => 'Release Dates {year}', 'meta_description' => 'x']);

        $this->travelTo('2026-11-15');
        $this->assertSame('Release Dates 2026', PageSeo::getForPath('/year-test')->printed()->meta_title);
        $this->travelTo('2026-12-29');
        $this->assertSame('Release Dates 2027', PageSeo::getForPath('/year-test')->printed()->meta_title);
    }

    /** A search result cuts what is longer, and a typed year or count goes stale. */
    public function test_every_text_fits_a_search_result_and_types_no_number(): void
    {
        foreach (require database_path('data/page_seo.php') as $path => $row) {
            $title = str_replace(['{games}', '{year}'], ['341,000+', '2027'], $row[1]);
            $text = str_replace(['{games}', '{year}'], ['341,000+', '2027'], $row[2]);

            $this->assertLessThanOrEqual(60, mb_strlen($title), "{$path}: {$title}");
            $this->assertLessThanOrEqual(155, mb_strlen($text), "{$path}: {$text}");
            $this->assertDoesNotMatchRegularExpression('/\b20\d\d\b/', $row[1].$row[2], $path);
        }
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
