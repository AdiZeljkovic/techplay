<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\GameRating;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Members score a game from one to ten; it was one to five until December 2026. */
class MembersScoreOutOfTenTest extends TestCase
{
    use RefreshDatabase;

    private function rate(Game $game, int $score): void
    {
        GameRating::create([
            'user_id' => User::factory()->create()->id, 'game_id' => $game->id, 'game_slug' => $game->slug,
            'rating' => $score, 'review' => null, 'is_draft' => false,
        ]);
    }

    public function test_ten_is_the_top_of_the_scale(): void
    {
        Game::create(['slug' => 'scored', 'name' => 'Scored']);
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/v1/games/scored/ratings', ['rating' => 10])->assertCreated()->assertJsonPath('rating', 10);

        foreach ([0, 11, 7.5] as $wrong) {
            $this->postJson('/api/v1/games/scored/ratings', ['rating' => $wrong])->assertUnprocessable();
        }
    }

    public function test_the_average_is_the_score_and_is_not_doubled(): void
    {
        $game = Game::create(['slug' => 'scored', 'name' => 'Scored']);
        foreach ([10, 7, 7] as $score) {
            $this->rate($game, $score);
        }

        $body = $this->getJson('/api/v1/games/scored/ratings')->assertOk()->json();

        $this->assertSame(8.0, (float) $body['aggregate']['average']);
        $this->assertSame(8.0, (float) $body['techplay_score']['community']);
        $this->assertSame([10 => 1, 9 => 0, 8 => 0, 7 => 2, 6 => 0, 5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0], $body['aggregate']['distribution']);
    }

    public function test_scores_given_out_of_five_are_doubled_and_can_go_back(): void
    {
        $game = Game::create(['slug' => 'scored', 'name' => 'Scored']);
        foreach ([1, 3, 5] as $stars) {
            $this->rate($game, $stars);
        }
        $migration = require database_path('migrations/2026_12_28_130000_members_score_out_of_ten.php');

        $migration->up();
        $this->assertSame([2, 6, 10], GameRating::orderBy('id')->pluck('rating')->all());

        $migration->down();
        $this->assertSame([1, 3, 5], GameRating::orderBy('id')->pluck('rating')->all());
    }
}
