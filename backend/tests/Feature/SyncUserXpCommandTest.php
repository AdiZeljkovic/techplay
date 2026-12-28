<?php

namespace Tests\Feature;

use App\Models\Rank;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SyncUserXpCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_puts_a_rank_back_in_step_and_never_takes_xp_away(): void
    {
        Rank::query()->delete();
        $low = Rank::create(['name' => 'Low', 'min_xp' => 0]);
        $high = Rank::create(['name' => 'High', 'min_xp' => 500]);

        $user = User::factory()->create();
        $user->forceFill(['xp' => 700, 'rank_id' => $low->id])->saveQuietly();

        $this->artisan('xp:sync')->assertSuccessful();

        $this->assertSame(700, (int) $user->fresh()->xp);
        $this->assertSame($high->id, $user->fresh()->rank_id);
    }
}
