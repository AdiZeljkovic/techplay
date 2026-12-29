<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\SignInHandover;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** A session never travels in an address: only a code that works once does. */
class SignInHandoverTest extends TestCase
{
    use RefreshDatabase;

    private function codeFor(string $token): string
    {
        $address = SignInHandover::address($token);

        $this->assertStringNotContainsString($token, urldecode($address));
        parse_str((string) parse_url($address, PHP_URL_QUERY), $query);

        return $query['code'];
    }

    public function test_the_code_is_traded_for_a_working_session(): void
    {
        $user = User::factory()->create();
        $code = $this->codeFor($user->createToken('auth_token')->plainTextToken);

        $token = $this->postJson('/api/v1/auth/exchange', ['code' => $code])->assertOk()->json('data.token');

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
    }

    public function test_the_code_works_once(): void
    {
        $code = $this->codeFor('1|secret');

        $this->postJson('/api/v1/auth/exchange', ['code' => $code])->assertOk();
        $this->postJson('/api/v1/auth/exchange', ['code' => $code])->assertStatus(422);
    }

    public function test_the_code_expires(): void
    {
        $code = $this->codeFor('1|secret');

        $this->travel(3)->minutes();

        $this->postJson('/api/v1/auth/exchange', ['code' => $code])->assertStatus(422);
    }

    public function test_a_made_up_code_gets_nothing(): void
    {
        $this->postJson('/api/v1/auth/exchange', ['code' => str_repeat('a', 64)])->assertStatus(422);
        $this->postJson('/api/v1/auth/exchange', ['code' => ['x']])->assertStatus(422);
        $this->postJson('/api/v1/auth/exchange')->assertStatus(422);
    }
}
