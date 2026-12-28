<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\User;
use App\Models\UserGame;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The page swallows a failed read and draws an empty timeline, so nothing but
 * a test notices when this endpoint breaks.
 */
class ProfileTimelineTest extends TestCase
{
    use RefreshDatabase;

    private function playerWithAFinishedGame(array $user = []): User
    {
        $player = User::factory()->create($user);
        $game = Game::create(['name' => 'Hades', 'slug' => 'hades']);

        UserGame::create([
            'user_id' => $player->id, 'game_id' => $game->id, 'status' => 'completed',
            'completed_at' => '2025-03-10', 'last_played_at' => '2025-03-10', 'hours_played' => 42,
        ]);

        return $player;
    }

    public function test_a_visitor_reads_the_years_and_the_finished_games(): void
    {
        $player = $this->playerWithAFinishedGame(['username' => 'openbook']);

        $this->getJson("/api/v1/users/{$player->username}/journal?finished=500")
            ->assertOk()
            ->assertJsonPath('data.completed_timeline.0.slug', 'hades')
            ->assertJsonPath('data.completed_timeline.0.completed_at', '2025-03-10')
            ->assertJsonPath('data.history.years.0.year', 2025)
            ->assertJsonPath('data.history.years.0.finished.0.slug', 'hades');
    }

    public function test_a_player_with_nothing_on_record_gets_an_empty_timeline(): void
    {
        User::factory()->create(['username' => 'newcomer']);

        $this->getJson('/api/v1/users/newcomer/journal')
            ->assertOk()
            ->assertJsonPath('data.completed_timeline', [])
            ->assertJsonPath('data.history.years', []);
    }

    public function test_a_private_timeline_stays_closed_to_a_stranger(): void
    {
        $this->playerWithAFinishedGame([
            'username' => 'hermit', 'profile_visibility' => User::VISIBILITY_FRIENDS,
        ]);

        $this->getJson('/api/v1/users/hermit/journal')->assertForbidden();
    }
}
