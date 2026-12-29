<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\OauthHandshake;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Only the browser that set off for a provider may come back from it. */
class OauthHandshakeTest extends TestCase
{
    use RefreshDatabase;

    public static function providers(): array
    {
        return [['discord'], ['google'], ['battlenet']];
    }

    #[DataProvider('providers')]
    public function test_setting_off_leaves_the_state_in_the_browser(string $provider): void
    {
        $response = $this->get("/api/v1/auth/{$provider}/redirect")->assertRedirect();
        parse_str((string) parse_url((string) $response->headers->get('Location'), PHP_URL_QUERY), $query);

        $cookie = $response->getCookie(OauthHandshake::COOKIE, false);

        $this->assertSame($query['state'], $cookie?->getValue());
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('lax', $cookie->getSameSite());
    }

    #[DataProvider('providers')]
    public function test_a_callback_address_sent_to_someone_else_signs_nobody_in(string $provider): void
    {
        // A state this app really issued, only not to this browser.
        Cache::put("battlenet:handshake:{$provider}-state", 'eu', 600);

        $location = (string) $this->get("/api/v1/auth/{$provider}/callback?code=theirs&state={$provider}-state")
            ->assertRedirect()->headers->get('Location');

        $this->assertStringContainsString('/login?error=oauth_expired', $location);
    }

    public function test_a_connect_link_works_only_for_the_member_who_pressed_the_button(): void
    {
        foreach (['discord', 'google'] as $provider) {
            $answer = $this->actingAs(User::factory()->create())->postJson("/api/v1/auth/{$provider}/link-intent")->assertOk();
            $state = $answer->json('data.state');

            $this->assertSame($state, $answer->getCookie(OauthHandshake::COOKIE, false)?->getValue());

            $elsewhere = (string) $this->get("/api/v1/auth/{$provider}/redirect?state={$state}")->headers->get('Location');
            $this->assertStringContainsString('/settings?error=', $elsewhere);
        }
    }
}
