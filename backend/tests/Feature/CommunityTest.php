<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\User;
use App\Models\UserGame;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CommunityTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_counts_everybody_and_shows_only_public_members_with_games(): void
    {
        $game = Game::create(['slug' => 'a-game', 'name' => 'A Game']);
        $shown = User::factory()->create(['xp' => 50, 'profile_visibility' => 'public']);
        $private = User::factory()->create(['xp' => 90, 'profile_visibility' => 'friends']);
        User::factory()->create(['xp' => 70, 'profile_visibility' => 'public']);

        foreach ([$shown, $private] as $user) {
            UserGame::create(['user_id' => $user->id, 'game_id' => $game->id, 'status' => 'playing']);
        }

        $this->getJson('/api/v1/community')->assertOk()
            ->assertJsonPath('data.members', 3)
            ->assertJsonCount(1, 'data.players')
            ->assertJsonPath('data.players.0.username', $shown->username)
            ->assertJsonPath('data.players.0.games', 1);
    }
}
