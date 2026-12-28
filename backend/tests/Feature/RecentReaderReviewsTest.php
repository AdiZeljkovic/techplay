<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\GameRating;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The newest reviews from the whole site. A score without words and a draft
 * are not reviews, and neither may surface here.
 */
class RecentReaderReviewsTest extends TestCase
{
    use RefreshDatabase;

    private function rate(string $slug, ?string $review, array $attrs = [], ?User $user = null): GameRating
    {
        $game = Game::firstOrCreate(['slug' => $slug], ['name' => ucfirst($slug), 'cover_url' => "https://example.com/{$slug}.jpg"]);

        $rating = new GameRating([
            'user_id' => ($user ?? User::factory()->create())->id,
            'game_id' => $game->id,
            'game_slug' => $slug,
            'rating' => 4,
            'review' => $review,
            'is_draft' => false,
            ...$attrs,
        ]);
        $rating->created_at = $attrs['created_at'] ?? now();
        $rating->save();

        return $rating;
    }

    public function test_it_lists_published_words_newest_first_with_their_game_and_author(): void
    {
        $author = User::factory()->create(['username' => 'reader']);
        $this->rate('older', 'Slow start, strong finish.', ['created_at' => now()->subDay()]);
        $this->rate('newer', 'Could not put it down.', [], $author);
        $this->rate('bare', null);
        $this->rate('hidden', 'Still writing this one.', ['is_draft' => true]);

        $data = $this->getJson('/api/v1/ratings/recent')->assertOk()->json('data');

        $this->assertSame(['newer', 'older'], array_column(array_column($data['items'], 'game'), 'slug'));
        $this->assertSame('reader', $data['items'][0]['user']['username']);
        $this->assertSame('Could not put it down.', $data['items'][0]['review']);
        $this->assertSame(4, $data['items'][0]['rating']);
        $this->assertSame(2, $data['pagination']['total']);
        $this->assertArrayNotHasKey('email', $data['items'][0]['user']);
    }

    public function test_it_pages(): void
    {
        foreach (range(1, 3) as $i) {
            $this->rate("game-{$i}", "Review number {$i}.", ['created_at' => now()->subMinutes($i)]);
        }

        $data = $this->getJson('/api/v1/ratings/recent?limit=2&page=2')->assertOk()->json('data');

        $this->assertSame(['game-3'], array_column(array_column($data['items'], 'game'), 'slug'));
        $this->assertSame(2, $data['pagination']['last_page']);
    }
}
