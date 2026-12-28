<?php

namespace Tests\Feature;

use App\Models\Friendship;
use App\Models\Game;
use App\Models\GameRating;
use App\Models\User;
use App\Models\UserGame;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UserRatingsTest extends TestCase
{
    use RefreshDatabase;

    private function game(string $slug): Game
    {
        return Game::create(['slug' => $slug, 'name' => ucfirst($slug), 'released' => '2020-01-01', 'genres' => [], 'platforms' => [], 'tags' => []]);
    }

    private function rate(User $user, Game $game, int $rating, ?string $review = null, bool $draft = false): GameRating
    {
        return GameRating::create(['user_id' => $user->id, 'game_id' => $game->id, 'game_slug' => $game->slug, 'rating' => $rating, 'review' => $review, 'is_draft' => $draft]);
    }

    public function test_it_lists_scores_with_and_without_words_and_counts_what_waits(): void
    {
        $user = User::factory()->create(['username' => 'critic']);
        [$a, $b, $c, $d] = [$this->game('a'), $this->game('b'), $this->game('c'), $this->game('d')];

        foreach ([$a, $c, $d] as $game) {
            UserGame::create(['user_id' => $user->id, 'game_id' => $game->id, 'status' => 'completed', 'completed_at' => now()]);
        }

        $this->rate($user, $a, 4, 'Worth every evening it took.');
        $this->rate($user, $b, 2);
        // A draft is nobody's business, and not a verdict yet.
        $this->rate($user, $c, 5, 'Still thinking about this one.', draft: true);

        $data = $this->getJson('/api/v1/users/critic/ratings')->assertOk()->json('data');

        $this->assertEqualsCanonicalizing(['a', 'b'], array_column(array_column($data['items'], 'game'), 'slug'));
        $this->assertEquals(['count' => 2, 'average' => 3, 'with_words' => 1, 'finished' => 3, 'waiting' => 2], $data['summary']);
        $this->assertEqualsCanonicalizing(['c', 'd'], array_column($data['waiting'], 'slug'));
    }

    public function test_one_review_has_an_address(): void
    {
        $user = User::factory()->create(['username' => 'critic', 'display_name' => 'The Critic']);
        $this->rate($user, $this->game('a'), 4, 'Worth every evening it took.');
        $this->rate($user, $this->game('b'), 5, 'Not ready to be read yet.', draft: true);

        $this->getJson('/api/v1/users/Critic/ratings/a')
            ->assertOk()
            ->assertJsonPath('data.rating', 4)
            ->assertJsonPath('data.user.name', 'The Critic')
            ->assertJsonPath('data.game.slug', 'a');

        $this->getJson('/api/v1/users/critic/ratings/b')->assertNotFound();
        $this->getJson('/api/v1/users/critic/ratings/nothing')->assertNotFound();
    }

    public function test_a_friends_only_profile_keeps_its_list_and_its_bare_scores(): void
    {
        $user = User::factory()->create(['username' => 'hermit', 'profile_visibility' => User::VISIBILITY_FRIENDS]);
        $this->rate($user, $this->game('a'), 4, 'Worth every evening it took.');
        $this->rate($user, $this->game('b'), 2);

        $this->getJson('/api/v1/users/hermit/ratings')->assertForbidden();
        $this->getJson('/api/v1/users/hermit/ratings/b')->assertForbidden();
        // The same words already stand under the game, with the same name on them.
        $this->getJson('/api/v1/users/hermit/ratings/a')->assertOk();

        $friend = User::factory()->create();
        Friendship::create(['sender_id' => $friend->id, 'receiver_id' => $user->id, 'status' => 'accepted']);
        Sanctum::actingAs($friend);

        $this->getJson('/api/v1/users/hermit/ratings')->assertOk()->assertJsonPath('data.summary.count', 2);
        $this->getJson('/api/v1/users/hermit/ratings/b')->assertOk();
    }
}
