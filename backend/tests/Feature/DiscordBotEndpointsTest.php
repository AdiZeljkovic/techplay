<?php

namespace Tests\Feature;

use App\Models\Guide;
use App\Models\Rank;
use App\Models\User;
use App\Services\StreakService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** What Professor Buffy is told, and what his commands do to an account. */
class DiscordBotEndpointsTest extends TestCase
{
    use RefreshDatabase;

    private const HEADERS = ['X-Discord-Bot-Token' => 'test-bot-secret'];

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.discord.bot_secret' => 'test-bot-secret']);
        Rank::query()->delete();
        Rank::create(['name' => 'Newcomer', 'min_xp' => 0, 'color' => '#808080', 'icon' => '/ranks/a.webp']);
        Rank::create(['name' => 'Player', 'min_xp' => 100, 'color' => '#909090', 'icon' => '/ranks/b.webp']);
    }

    private function member(string $discordId, int $xp = 0, array $more = []): User
    {
        return User::factory()->create($more + [
            'discord_id' => $discordId,
            'xp' => $xp,
            'rank_id' => Rank::where('min_xp', '<=', $xp)->orderByDesc('min_xp')->value('id'),
        ]);
    }

    private function bot(string $path, array $body = [])
    {
        return $this->withHeaders(self::HEADERS)->postJson("/api/v1/discord/{$path}", $body);
    }

    public function test_a_daily_claim_is_the_same_claim_as_on_the_site(): void
    {
        $user = $this->member('111', 60);

        $this->bot('daily', ['discord_id' => '111'])->assertOk()
            ->assertJson(['xp_awarded' => 55, 'streak' => 1, 'streak_bonus' => 5]);

        $user = $user->fresh('rank');
        $this->assertSame(1, (int) $user->active_days_count);
        // 60 + 55 crosses the line, and the rank goes with it.
        $this->assertSame('Player', $user->rank->name);
        $this->assertNull(app(StreakService::class)->claim($user));
    }

    public function test_a_second_claim_says_how_long_until_midnight(): void
    {
        $this->travelTo(now()->setTime(21, 10));
        $this->member('111');
        $this->bot('daily', ['discord_id' => '111'])->assertOk();

        $this->bot('daily', ['discord_id' => '111'])->assertStatus(429)
            ->assertJson(['already_claimed' => true, 'hours_left' => 3]);
    }

    public function test_a_gift_moves_both_ranks(): void
    {
        $from = $this->member('111', 120);
        $to = $this->member('222', 80);

        $this->bot('gift', ['sender_discord_id' => '111', 'receiver_discord_id' => '222', 'amount' => 50])->assertOk();

        $this->assertSame([70, 'Newcomer'], [(int) $from->fresh()->xp, $from->fresh('rank')->rank->name]);
        $this->assertSame([130, 'Player'], [(int) $to->fresh()->xp, $to->fresh('rank')->rank->name]);
    }

    public function test_nobody_gives_what_they_do_not_have(): void
    {
        $from = $this->member('111', 40);
        $this->member('222');

        $this->bot('gift', ['sender_discord_id' => '111', 'receiver_discord_id' => '222', 'amount' => 50])->assertStatus(400);

        $this->assertSame(40, (int) $from->fresh()->xp);
    }

    public function test_an_admin_correction_moves_the_rank(): void
    {
        $user = $this->member('111', 120);

        $this->bot('admin/xp/remove', ['discord_id' => '111', 'amount' => 50])->assertOk();
        $this->assertSame('Newcomer', $user->fresh('rank')->rank->name);

        $this->bot('admin/xp/give', ['discord_id' => '111', 'amount' => 50])->assertOk();
        $this->assertSame('Player', $user->fresh('rank')->rank->name);
    }

    public function test_a_friends_only_profile_keeps_its_shelf_out_of_the_channel(): void
    {
        $this->member('111', 10);
        $this->member('222', 10, ['profile_visibility' => User::VISIBILITY_FRIENDS]);

        $this->withHeaders(self::HEADERS)->getJson('/api/v1/discord/user/111')->assertOk()
            ->assertJsonPath('private', false)
            ->assertJsonStructure(['stats' => ['games', 'completed']]);

        $this->withHeaders(self::HEADERS)->getJson('/api/v1/discord/user/222')->assertOk()
            ->assertJsonPath('private', true)
            ->assertJsonPath('stats', null)
            ->assertJsonPath('player_card', null)
            ->assertJsonPath('user.rank', 'Newcomer');
    }

    public function test_the_roster_comes_back_with_the_rank_of_every_linked_member(): void
    {
        $this->member('111', 150);
        $this->member('333', 150);

        $this->bot('membership/sync', ['discord_ids' => ['111', '222']])->assertOk()
            ->assertJsonPath('data.ranks', [['discord_id' => '111', 'rank' => 'Player']]);
    }

    public function test_a_guide_knocks_on_the_bots_door_like_an_article_does(): void
    {
        config(['services.discord.publish_url' => 'http://127.0.0.1:8099/publish']);
        Http::fake();

        $guide = Guide::create([
            'title' => 'A first guide', 'slug' => 'a-first-guide', 'content' => '<p>Text</p>', 'excerpt' => 'Short',
            'difficulty' => 'beginner', 'status' => 'draft', 'author_id' => User::factory()->create()->id,
        ]);
        Http::assertNotSent(fn ($r) => str_contains($r->url(), ':8099'));

        $guide->update(['status' => 'published', 'published_at' => now()]);

        Http::assertSent(fn ($r) => str_contains($r->url(), ':8099')
            && $r['type'] === 'guides'
            && $r['item']['slug'] === 'a-first-guide'
            && $r['item']['published_at'] !== null);
    }

    public function test_every_bot_endpoint_refuses_a_stranger(): void
    {
        foreach (['daily', 'gift', 'admin/xp/give', 'admin/xp/remove', 'membership/sync', 'presence'] as $path) {
            $this->postJson("/api/v1/discord/{$path}", [])->assertStatus(401);
        }
    }
}
