<?php

namespace Tests\Feature;

use App\Jobs\EnrichSteamBatch;
use App\Models\Article;
use App\Models\BrokenLink;
use App\Models\Category;
use App\Models\Game;
use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

/** What runs while nobody watches. Each of these failed quietly for weeks or months. */
class NightlyWorkTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_prune_finishes_on_the_tables_there_are(): void
    {
        $this->artisan('prune:derived-history')->assertSuccessful();
    }

    public function test_a_game_without_a_trailer_is_searched_for_only_once(): void
    {
        config(['services.youtube.key' => 'a-key', 'services.youtube.daily_budget' => 10]);
        Http::fake(['www.googleapis.com/*' => Http::response(['items' => []])]);

        foreach (['One Obscure Game', 'Another Obscure Game'] as $name) {
            Game::create(['name' => $name, 'slug' => str($name)->slug(), 'released' => '2015-01-01']);
        }

        $this->artisan('games:enrich-trailers')->assertSuccessful();
        $this->artisan('games:enrich-trailers')->assertSuccessful();

        Http::assertSentCount(2);
        $this->assertSame(2, DB::table('game_external_ids')->where('provider', 'youtube')->count());
    }

    public function test_a_search_that_was_refused_leaves_its_reason_in_the_log(): void
    {
        config(['services.youtube.key' => 'a-key', 'services.youtube.daily_budget' => 10]);
        Http::fake(['www.googleapis.com/*' => Http::response(['error' => ['errors' => [['reason' => 'quotaExceeded']]]], 403)]);
        Game::create(['name' => 'One Obscure Game', 'slug' => 'one-obscure-game', 'released' => '2015-01-01']);
        Log::spy();

        $this->artisan('games:enrich-trailers')->assertFailed();

        Log::shouldHaveReceived('error')
            ->withArgs(fn ($message) => str_contains($message, 'one-obscure-game: quotaExceeded (403)'))
            ->once();
    }

    public function test_a_search_that_was_refused_is_a_failure_and_keeps_the_key_to_itself(): void
    {
        config(['services.youtube.key' => 'a-key', 'services.youtube.daily_budget' => 10]);
        Http::fake(['www.googleapis.com/*' => Http::response(['error' => 'quota'], 403)]);
        Game::create(['name' => 'One Obscure Game', 'slug' => 'one-obscure-game', 'released' => '2015-01-01']);

        $this->artisan('games:enrich-trailers')->assertFailed()->doesntExpectOutputToContain('a-key');

        $this->assertSame(0, DB::table('game_external_ids')->count());
    }

    public function test_a_link_taken_out_of_the_article_leaves_the_list(): void
    {
        Http::fake(['gone.example/*' => Http::response('', 404)]);
        $category = Category::firstOrCreate(['slug' => 'news'], ['name' => 'News', 'type' => 'news']);
        $article = Article::create([
            'title' => 'A story with a dead link', 'slug' => 'a-story-with-a-dead-link', 'status' => 'published', 'published_at' => now()->subDay(),
            'content' => '<p><a href="https://gone.example/page">here</a></p>', 'category_id' => $category->id, 'author_id' => User::factory()->create()->id,
        ]);

        $this->artisan('seo:scan-links')->assertSuccessful();
        $this->assertSame(1, BrokenLink::where('is_fixed', false)->count());

        $article->update(['content' => '<p>Nothing to follow.</p>']);
        $this->artisan('seo:scan-links')->assertSuccessful();
        $this->assertSame(0, BrokenLink::where('is_fixed', false)->count());
    }

    public function test_steam_is_asked_by_the_clock(): void
    {
        $batch = collect(app(Schedule::class)->events())->first(fn ($e) => $e->description === EnrichSteamBatch::class);

        $this->assertSame('*/5 * * * *', $batch?->expression);
    }
}
