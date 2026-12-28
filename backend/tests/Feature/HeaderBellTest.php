<?php

namespace Tests\Feature;

use App\Models\Friendship;
use App\Models\Game;
use App\Models\User;
use App\Services\ChatService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * What the header asks for on every page: the bell, the envelope, and the
 * search box that finds a member.
 */
class HeaderBellTest extends TestCase
{
    use RefreshDatabase;

    /** @param array<string, mixed> $data */
    private function notice(User $to, array $data, string $class = 'App\\Notifications\\Any', ?string $at = null): string
    {
        $id = (string) Str::uuid();

        DB::table('notifications')->insert([
            'id' => $id, 'type' => $class, 'notifiable_type' => User::class, 'notifiable_id' => $to->id,
            'data' => json_encode($data), 'created_at' => $at ?? now(), 'updated_at' => now(),
        ]);

        return $id;
    }

    public function test_a_row_says_who_it_is_about_and_shows_the_cover_of_its_game(): void
    {
        $me = User::factory()->create();
        Game::create(['name' => 'Celeste', 'slug' => 'celeste', 'cover_url' => 'https://img.example/celeste.jpg']);

        $this->notice($me, ['type' => 'comment_reply', 'title' => 'Mia replied', 'message' => 'Yes', 'sender_username' => 'mia', 'sender_avatar_url' => 'https://img.example/mia.jpg'], at: now()->subMinutes(3));
        $this->notice($me, ['type' => 'wishlist_releasing', 'title' => 'Celeste is out today!', 'game_slug' => 'celeste'], at: now()->subMinutes(2));
        $this->notice($me, ['type' => 'forum_reply', 'replier_name' => 'Mia', 'thread_title' => 'Best boss?'], at: now()->subMinute());

        $rows = $this->actingAs($me)->getJson('/api/v1/notifications')->assertOk()->json('data');

        $this->assertSame('Mia replied to your thread', $rows[0]['title']);
        $this->assertSame('Best boss?', $rows[0]['message']);
        $this->assertSame('https://img.example/celeste.jpg', $rows[1]['icon_path']);
        $this->assertSame('mia', $rows[2]['sender_username']);
        $this->assertSame('https://img.example/mia.jpg', $rows[2]['sender_avatar_url']);
    }

    public function test_the_counts_name_a_fresh_rank_up_until_it_is_read(): void
    {
        $me = User::factory()->create();
        $rankUp = 'App\\Notifications\\RankUpNotification';

        $this->notice($me, ['type' => 'rank_up', 'rank' => 'Silver'], $rankUp, now()->subMonth());
        $this->actingAs($me)->getJson('/api/v1/user/notifications/counts')->assertOk()->assertJsonPath('rank_up', null);

        $id = $this->notice($me, ['type' => 'rank_up', 'rank' => 'Gold'], $rankUp);
        $this->actingAs($me)->getJson('/api/v1/user/notifications/counts')->assertJsonPath('rank_up', ['id' => $id, 'rank' => 'Gold']);

        $this->actingAs($me)->patchJson("/api/v1/notifications/{$id}/read")->assertOk();
        $this->actingAs($me)->getJson('/api/v1/user/notifications/counts')->assertJsonPath('rank_up', null)->assertJsonPath('unread_notifications', 1);
    }

    public function test_the_hub_says_who_was_asked_what_a_friend_plays_and_who_is_in_a_group(): void
    {
        $me = User::factory()->create();
        $friend = User::factory()->create();
        $asked = User::factory()->create();
        Friendship::create(['sender_id' => $me->id, 'receiver_id' => $friend->id, 'status' => 'accepted']);
        Friendship::create(['sender_id' => $me->id, 'receiver_id' => $asked->id, 'status' => 'pending']);
        DB::table('presences')->insert(['user_id' => $friend->id, 'game_name' => 'Celeste', 'game_slug' => 'celeste', 'source' => 'manual', 'is_active' => true, 'started_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        app(ChatService::class)->createGroup($me, 'Squad', [$friend->id]);

        $this->actingAs($me)->getJson('/api/v1/social')->assertOk()
            ->assertJsonPath('data.friends.0.game', 'Celeste')
            ->assertJsonPath('data.friends.0.game_slug', 'celeste')
            ->assertJsonPath('data.sent', [$asked->id]);

        $this->actingAs($me)->getJson('/api/v1/conversations')->assertOk()
            ->assertJsonCount(1, 'data.0.members')
            ->assertJsonPath('data.0.members.0.username', $friend->username);
    }

    public function test_a_member_is_found_by_their_username(): void
    {
        User::factory()->create(['username' => 'xlbanana47', 'display_name' => null]);

        $this->getJson('/api/v1/search/users?q=banana')->assertOk()
            ->assertJsonPath('count', 1)
            ->assertJsonPath('results.0.slug', 'xlbanana47');
    }
}
