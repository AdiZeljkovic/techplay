<?php

namespace Tests\Feature;

use App\Models\ConnectedAccount;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Linking a Steam account, and the substitution that quietly broke it.
 *
 * PHP rewrites a dot in a query-string key to an underscore, so the assertion
 * Steam sends as `openid.claimed_id` arrives in `$request->all()` as
 * `openid_claimed_id`. check_authentication requires every field echoed back
 * under its original name, so verification answered is_valid:false every time
 * — three attempts across two weeks, all redirecting to an error flag nothing
 * displayed. From the outside it was a button that did nothing.
 */
class SteamOpenIdCallbackTest extends TestCase
{
    use RefreshDatabase;

    /** A realistic assertion, with the dots Steam actually sends. */
    private function callbackUrl(string $state, string $steamId = '76561198000000001', array $with = []): string
    {
        $params = [
            'state' => $state,
            'openid.ns' => 'http://specs.openid.net/auth/2.0',
            'openid.mode' => 'id_res',
            'openid.op_endpoint' => 'https://steamcommunity.com/openid/login',
            'openid.claimed_id' => 'https://steamcommunity.com/openid/id/'.$steamId,
            'openid.identity' => 'https://steamcommunity.com/openid/id/'.$steamId,
            'openid.return_to' => url('/api/v1/connected-accounts/steam/callback').'?state='.$state,
            'openid.response_nonce' => '2026-08-22T20:00:00Zabcdef',
            'openid.assoc_handle' => '1234567890',
            'openid.signed' => 'signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle',
            'openid.sig' => 'Zm9vYmFyc2ln',
        ];

        // http_build_query keeps the dots; it is the *reading* side that
        // rewrites them, which is the whole point of this test.
        return '/api/v1/connected-accounts/steam/callback?'.http_build_query($with + $params);
    }

    public function test_a_valid_assertion_links_the_account(): void
    {
        Queue::fake();

        $user = User::factory()->create();
        $state = Str::random(48);
        Cache::put('steam:link:'.$state, $user->id, now()->addMinutes(10));

        Http::fake([
            'steamcommunity.com/openid/login' => Http::response("ns:http://specs.openid.net/auth/2.0\nis_valid:true\n"),
            '*' => Http::response(['response' => ['players' => [['personaname' => 'garamel94']]]]),
        ]);

        $this->get($this->callbackUrl($state))
            ->assertRedirectContains('steam_connected=1');

        $account = ConnectedAccount::where('user_id', $user->id)->where('provider', 'steam')->first();

        $this->assertNotNull($account, 'The callback verified the assertion but stored nothing.');
        $this->assertSame('76561198000000001', $account->provider_user_id);
    }

    /**
     * The regression itself: what we send back to Steam.
     *
     * Against the old controller every key here arrived as `openid_sig`,
     * `openid_signed` and so on, and the only dotted one was the mode this
     * code sets itself.
     */
    public function test_the_assertion_is_echoed_back_with_its_dots_intact(): void
    {
        Queue::fake();

        $user = User::factory()->create();
        $state = Str::random(48);
        Cache::put('steam:link:'.$state, $user->id, now()->addMinutes(10));

        Http::fake([
            'steamcommunity.com/openid/login' => Http::response("is_valid:true\n"),
            '*' => Http::response(['response' => ['players' => []]]),
        ]);

        $this->get($this->callbackUrl($state));

        Http::assertSent(function ($request) {
            if (! str_contains($request->url(), 'steamcommunity.com/openid/login')) {
                return false;
            }

            $data = $request->data();

            return ($data['openid.mode'] ?? null) === 'check_authentication'
                && isset($data['openid.sig'], $data['openid.signed'], $data['openid.claimed_id'])
                // Our own handle is not part of the assertion and must not travel.
                && ! isset($data['state'])
                // And nothing may arrive under the rewritten name.
                && ! isset($data['openid_sig']);
        });
    }

    public function test_an_assertion_steam_rejects_links_nothing(): void
    {
        Queue::fake();

        $user = User::factory()->create();
        $state = Str::random(48);
        Cache::put('steam:link:'.$state, $user->id, now()->addMinutes(10));

        Http::fake([
            'steamcommunity.com/openid/login' => Http::response("is_valid:false\n"),
            '*' => Http::response([]),
        ]);

        $this->get($this->callbackUrl($state))
            ->assertRedirectContains('steam_error=1');

        $this->assertDatabaseMissing('connected_accounts', ['user_id' => $user->id, 'provider' => 'steam']);
    }

    /** A callback with no signature never reaches Steam at all. */
    public function test_a_callback_without_a_signature_is_refused_locally(): void
    {
        Http::fake();

        $user = User::factory()->create();
        $state = Str::random(48);
        Cache::put('steam:link:'.$state, $user->id, now()->addMinutes(10));

        $this->get('/api/v1/connected-accounts/steam/callback?state='.$state)
            ->assertRedirectContains('steam_error=1');

        Http::assertNothingSent();
    }

    /** The handle is single-use, so a replayed callback links nothing. */
    public function test_a_replayed_callback_finds_no_handle(): void
    {
        Queue::fake();

        $user = User::factory()->create();
        $state = Str::random(48);
        Cache::put('steam:link:'.$state, $user->id, now()->addMinutes(10));

        Http::fake([
            'steamcommunity.com/openid/login' => Http::response("is_valid:true\n"),
            '*' => Http::response(['response' => ['players' => []]]),
        ]);

        $url = $this->callbackUrl($state);

        $this->get($url)->assertRedirectContains('steam_connected=1');
        $this->get($url)->assertRedirectContains('steam_error=1');

        $this->assertSame(1, ConnectedAccount::where('user_id', $user->id)->count());
    }

    private function steamSaysYes(): void
    {
        Http::fake([
            'steamcommunity.com/openid/login' => Http::response("is_valid:true\n"),
            '*' => Http::response(['response' => ['players' => []]]),
        ]);
    }

    private function handleFor(User $user): string
    {
        $state = Str::random(48);
        Cache::put('steam:link:'.$state, $user->id, now()->addMinutes(10));

        return $state;
    }

    /**
     * Whose account it is comes out of what Steam signed.
     *
     * PHP hears `openid.claimed_id` and `openid_claimed_id` as one name, and
     * the second is not part of the assertion. Sent beside a real one it was
     * the value this callback believed: sign in to Steam as yourself, link
     * somebody else's account.
     */
    public function test_an_id_steam_did_not_sign_is_ignored(): void
    {
        Queue::fake();
        $this->steamSaysYes();

        $user = User::factory()->create();

        $this->get($this->callbackUrl($this->handleFor($user)).'&openid_claimed_id='.urlencode('https://steamcommunity.com/openid/id/76561198999999999'))
            ->assertRedirectContains('steam_connected=1');

        $this->assertSame('76561198000000001', ConnectedAccount::where('user_id', $user->id)->value('provider_user_id'));
    }

    /** An assertion Steam made for some other site is a real one too. */
    public function test_an_assertion_made_for_another_address_is_refused(): void
    {
        $this->steamSaysYes();

        $user = User::factory()->create();
        $state = $this->handleFor($user);

        $this->get($this->callbackUrl($state, with: ['openid.return_to' => 'https://elsewhere.example/steam?state='.$state]))
            ->assertRedirectContains('steam_error=1');

        Http::assertNothingSent();
        $this->assertDatabaseMissing('connected_accounts', ['user_id' => $user->id]);
    }

    /** One Steam account, one member — the rule the other four platforms already had. */
    public function test_a_steam_account_belongs_to_one_member(): void
    {
        Queue::fake();
        $this->steamSaysYes();

        $first = User::factory()->create();
        $this->get($this->callbackUrl($this->handleFor($first)))->assertRedirectContains('steam_connected=1');

        $second = User::factory()->create();
        $this->get($this->callbackUrl($this->handleFor($second)))->assertRedirectContains('steam_error=taken');

        $this->assertDatabaseMissing('connected_accounts', ['user_id' => $second->id]);
    }

    /** An address nobody was sent to costs one cache read, not a request to Steam. */
    public function test_an_unknown_handle_asks_steam_nothing(): void
    {
        Http::fake();

        $this->get($this->callbackUrl('nobody-was-given-this'))->assertRedirectContains('steam_error=1');

        Http::assertNothingSent();
    }
}
