<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DraftReviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_draft_reviews_stay_private_and_earn_nothing(): void
    {
        $user = User::factory()->create(['xp' => 0]);
        Sanctum::actingAs($user);
        $game = Game::create(['slug' => 'draft-game', 'name' => 'Draft Game', 'rating' => 4]);

        $this->postJson("/api/v1/games/{$game->slug}/ratings", [
            'rating' => 4,
            'review' => 'This is my unfinished thought about the game.',
            'is_draft' => true,
        ])->assertStatus(201);

        // hidden from the public game page
        $this->getJson("/api/v1/games/{$game->slug}/ratings")
            ->assertStatus(200)
            ->assertJsonPath('aggregate.count', 0);

        // no XP until it goes public
        $this->assertSame(0, $user->fresh()->xp);
    }

    public function test_publishing_a_draft_awards_xp_once(): void
    {
        $user = User::factory()->create(['xp' => 0]);
        Sanctum::actingAs($user);
        $game = Game::create(['slug' => 'publish-game', 'name' => 'Publish Game', 'rating' => 4]);

        $payload = ['rating' => 5, 'review' => 'A properly finished review of this game.'];

        $this->postJson("/api/v1/games/{$game->slug}/ratings", $payload + ['is_draft' => true]);
        $this->assertSame(0, $user->fresh()->xp);

        $this->postJson("/api/v1/games/{$game->slug}/ratings", $payload + ['is_draft' => false]);
        $xpAfterPublish = $user->fresh()->xp;
        $this->assertGreaterThan(0, $xpAfterPublish);

        // editing a published review must not pay out again
        $this->postJson("/api/v1/games/{$game->slug}/ratings", ['rating' => 4, 'review' => 'Edited after publishing, still the same review.']);
        $this->assertSame($xpAfterPublish, $user->fresh()->xp);

        $this->assertDatabaseHas('game_ratings', ['user_id' => $user->id, 'game_slug' => 'publish-game', 'is_draft' => false]);
    }
}
