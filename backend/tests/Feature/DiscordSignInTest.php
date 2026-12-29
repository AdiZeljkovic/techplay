<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserIntegration;
use App\Services\OauthHandshake;
use App\Services\Socialite\DiscordProvider;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;
use Mockery;
use Tests\TestCase;

/**
 * Signing in with Discord.
 *
 * The driver was never registered, so every call threw and both buttons led to
 * a 500. Registering it makes the callback reachable — which is exactly why the
 * account-linking rules below had to be fixed in the same change: matching an
 * email address is not proof of owning the account behind it.
 */
class DiscordSignInTest extends TestCase
{
    use RefreshDatabase;

    private function pretendDiscordReturns(array $raw): void
    {
        $user = (new SocialiteUser)->setRaw($raw)->map([
            'id' => $raw['id'],
            'nickname' => $raw['username'] ?? null,
            'name' => $raw['global_name'] ?? $raw['username'] ?? null,
            'email' => $raw['email'] ?? null,
            'avatar' => null,
        ]);
        $user->token = 'access-token';
        $user->refreshToken = 'refresh-token';

        $driver = Mockery::mock();
        $driver->shouldReceive('stateless')->andReturnSelf();
        $driver->shouldReceive('user')->andReturn($user);

        Socialite::shouldReceive('driver')->with('discord')->andReturn($driver);
    }

    public function test_the_discord_driver_is_registered(): void
    {
        // The whole flow used to die here: "Driver [discord] not supported".
        $this->assertInstanceOf(
            DiscordProvider::class,
            Socialite::driver('discord')
        );
    }

    public function test_an_unverified_discord_address_cannot_claim_an_existing_account(): void
    {
        $victim = User::factory()->create([
            'email' => 'victim@example.com',
            'email_verified_at' => now(),
        ]);

        // Anyone can put someone else's address on a Discord account; only
        // confirming it proves anything.
        $this->pretendDiscordReturns([
            'id' => '999',
            'username' => 'attacker',
            'email' => 'victim@example.com',
            'verified' => false,
        ]);

        $response = $this->withUnencryptedCookie(OauthHandshake::COOKIE, 'begun-here')->get('/api/v1/auth/discord/callback?state=begun-here');

        $response->assertRedirect();
        $this->assertStringContainsString('error=', $response->headers->get('Location'));

        $victim->refresh();
        $this->assertNull($victim->discord_id, 'the victim account must not be linked');
        $this->assertSame(0, $victim->tokens()->count(), 'no session may be issued');
    }

    public function test_a_verified_discord_address_will_not_claim_an_unverified_local_account(): void
    {
        // Both sides have to have proved the same mailbox. An unverified local
        // account is one somebody registered — not necessarily its owner.
        $squatted = User::factory()->create([
            'email' => 'taken@example.com',
            'email_verified_at' => null,
        ]);

        $this->pretendDiscordReturns([
            'id' => '1000',
            'username' => 'someone',
            'email' => 'taken@example.com',
            'verified' => true,
        ]);

        $response = $this->withUnencryptedCookie(OauthHandshake::COOKIE, 'begun-here')->get('/api/v1/auth/discord/callback?state=begun-here');

        $response->assertRedirect();
        $this->assertStringContainsString('error=', $response->headers->get('Location'));
        $this->assertNull($squatted->fresh()->discord_id);
    }

    public function test_a_verified_address_on_both_sides_links_and_signs_in(): void
    {
        $user = User::factory()->create([
            'email' => 'player@example.com',
            'email_verified_at' => now(),
        ]);

        $this->pretendDiscordReturns([
            'id' => '1234567890',
            'username' => 'player',
            'email' => 'player@example.com',
            'verified' => true,
        ]);

        $response = $this->withUnencryptedCookie(OauthHandshake::COOKIE, 'begun-here')->get('/api/v1/auth/discord/callback?state=begun-here');

        $response->assertRedirect();
        $this->assertStringContainsString('/auth/callback?code=', $response->headers->get('Location'));
        $this->assertSame('1234567890', $user->fresh()->discord_id);
    }

    public function test_discord_without_an_email_is_turned_away_rather_than_crashing(): void
    {
        $this->pretendDiscordReturns([
            'id' => '2000',
            'username' => 'noemail',
            'verified' => false,
        ]);

        $response = $this->withUnencryptedCookie(OauthHandshake::COOKIE, 'begun-here')->get('/api/v1/auth/discord/callback?state=begun-here');

        $response->assertRedirect();
        $this->assertStringContainsString('error=', $response->headers->get('Location'));
        $this->assertSame(0, User::where('discord_id', '2000')->count());
    }

    private function comeBack(string $query = '')
    {
        return $this->withUnencryptedCookie(OauthHandshake::COOKIE, 'begun-here')->get('/api/v1/auth/discord/callback?state=begun-here'.$query);
    }

    public function test_pressing_cancel_is_not_a_failure(): void
    {
        $to = $this->comeBack('&error=access_denied')->assertRedirect()->headers->get('Location');

        $this->assertStringContainsString('/login?error=oauth_cancelled&with=discord', $to);
    }

    /** The sign-in page sends a signed-in member straight on, and the reason with it. */
    public function test_a_member_who_cancels_connecting_lands_in_settings(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $state = $this->postJson('/api/v1/auth/discord/link-intent')->assertOk()->json('data.state');

        $to = $this->withUnencryptedCookie(OauthHandshake::COOKIE, $state)
            ->get("/api/v1/auth/discord/callback?state={$state}&error=access_denied")->headers->get('Location');

        $this->assertStringContainsString('/settings?error=oauth_cancelled', $to);
    }

    /** Our server is offered once. Leaving it is an answer, and signing in does not overrule it. */
    public function test_a_returning_member_is_not_put_back_on_the_server(): void
    {
        config(['services.discord.bot_token' => 'bot', 'services.discord.guild_id' => '1']);
        Http::fake(['discord.com/*' => Http::response([], 201)]);
        User::factory()->create(['discord_id' => '777', 'email_verified_at' => now()]);
        $this->pretendDiscordReturns(['id' => '777', 'username' => 'player', 'email' => 'p@example.com', 'verified' => true]);

        $this->assertStringContainsString('/auth/callback?code=', $this->comeBack()->headers->get('Location'));

        Http::assertNotSent(fn ($request) => str_contains($request->url(), '/guilds/'));
    }

    public function test_discord_can_be_taken_off_the_account(): void
    {
        $user = User::factory()->create(['discord_id' => '777', 'email_verified_at' => now()]);
        $user->forceFill(['gamertags' => ['discord' => 'player', 'steam' => 'p']])->save();
        UserIntegration::create(['user_id' => $user->id, 'provider' => 'discord', 'access_token' => 'a']);
        Sanctum::actingAs($user);

        $this->deleteJson('/api/v1/auth/discord')->assertOk();

        $this->assertNull($user->fresh()->discord_id);
        $this->assertSame(['steam' => 'p'], $user->fresh()->gamertags);
        $this->assertSame(0, UserIntegration::where('user_id', $user->id)->count());
        $this->deleteJson('/api/v1/auth/discord')->assertStatus(422);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }
}
