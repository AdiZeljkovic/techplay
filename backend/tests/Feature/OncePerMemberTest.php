<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\OncePerMember;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OncePerMemberTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_reward_is_claimed_once_for_each_member(): void
    {
        [$one, $two] = User::factory()->count(2)->create();
        $marks = app(OncePerMember::class);

        $this->assertTrue($marks->claim($one, 'game_completed:7'));
        $this->assertFalse($marks->claim($one, 'game_completed:7'));
        $this->assertTrue($marks->claim($one, 'game_completed:8'));
        $this->assertTrue($marks->claim($two, 'game_completed:7'));
    }
}
