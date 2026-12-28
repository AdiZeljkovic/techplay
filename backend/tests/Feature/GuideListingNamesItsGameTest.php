<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\Guide;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

/**
 * The guide listing says which game each guide belongs to.
 *
 * The front page groups guides by game. The listing carried only `game_id`,
 * so naming the game cost one more request per guide.
 */
class GuideListingNamesItsGameTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Cache::flush();
    }

    private function guide(?int $gameId): Guide
    {
        return Guide::create([
            'title' => 'Test guide',
            'slug' => 'test-guide-'.uniqid(),
            'content' => '<p>Body</p>',
            'excerpt' => 'Short',
            'difficulty' => 'beginner',
            'author_id' => User::factory()->create()->id,
            'game_id' => $gameId,
            'status' => 'published',
            'published_at' => now()->subDay(),
        ]);
    }

    public function test_a_guide_in_the_listing_carries_its_game(): void
    {
        $game = Game::create(['name' => 'Elden Ring', 'slug' => 'elden-ring']);
        $this->guide($game->id);

        $this->getJson('/api/v1/guides')
            ->assertOk()
            ->assertJsonPath('data.0.game.name', 'Elden Ring')
            ->assertJsonPath('data.0.game.slug', 'elden-ring');
    }

    public function test_a_guide_without_a_game_is_still_listed(): void
    {
        $this->guide(null);

        $this->getJson('/api/v1/guides')
            ->assertOk()
            ->assertJsonPath('data.0.game', null);
    }
}
