<?php

namespace Tests\Feature;

use App\Jobs\SyncXboxLibrary;
use App\Models\ConnectedAccount;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * A gamertag is connected only by the person who owns it.
 *
 * Anyone can type any gamertag. Until 29 Dec 2026 that was enough: the profile
 * showed it, the library behind it was imported, and its real owner was turned
 * away. The proof is a short code in the Xbox bio, read back by us.
 *
 * The bio arrives as Xbox sends it: "TP-F0ZIVN\r", measured on a real account.
 */
class XboxOwnershipVerificationTest extends TestCase
{
    use RefreshDatabase;

    private const XUID = '2533274884774855';

    private string $bio = '';

    private bool $down = false;

    protected function setUp(): void
    {
        parent::setUp();

        Queue::fake();
        config(['services.openxbl.key' => 'test-key', 'services.openxbl.api_key' => 'test-key']);

        /** An Xbox profile as OpenXBL returns one: a flat list of id/value pairs. */
        Http::fake(['*xbl.io*' => fn () => $this->down ? Http::response([], 500) : Http::response(['content' => [
            'people' => [['xuid' => self::XUID, 'gamertag' => 'RespawnBA', 'gamerScore' => '1234', 'displayPicRaw' => 'https://example.test/pic.png']],
            'profileUsers' => [['id' => self::XUID, 'settings' => [
                ['id' => 'Gamertag', 'value' => 'RespawnBA'],
                ['id' => 'Gamerscore', 'value' => '1234'],
                ['id' => 'GameDisplayPicRaw', 'value' => 'https://example.test/pic.png'],
                ['id' => 'Bio', 'value' => $this->bio],
            ]]],
        ]])]);
    }

    private function member(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        return $user;
    }

    private function row(User $user, bool $proven): ConnectedAccount
    {
        return ConnectedAccount::create([
            'user_id' => $user->id, 'provider' => 'xbox', 'provider_user_id' => self::XUID,
            'display_name' => 'RespawnBA', 'sync_status' => 'done', 'visibility' => 'public',
            'metadata' => $proven ? ['verified_at' => now()->toIso8601String()] : [],
        ]);
    }

    private function askForACode(): string
    {
        return $this->postJson('/api/v1/connected-accounts/xbox/connect', ['gamertag' => 'RespawnBA'])->assertOk()->json('data.code');
    }

    private function confirm()
    {
        return $this->postJson('/api/v1/connected-accounts/xbox/verify/confirm');
    }

    public function test_typing_a_gamertag_connects_nothing(): void
    {
        $this->member();

        $this->assertMatchesRegularExpression('/^TP-[A-Z0-9]{6}$/', $this->askForACode());
        $this->assertSame(0, ConnectedAccount::count());
        Queue::assertNothingPushed();
    }

    public function test_the_code_in_the_bio_connects_it_and_starts_the_import(): void
    {
        $user = $this->member();
        $this->bio = 'Some words and '.$this->askForACode()."\r";

        $this->confirm()->assertOk();

        $account = ConnectedAccount::where('user_id', $user->id)->where('provider', 'xbox')->firstOrFail();
        $this->assertTrue($account->isProven());
        $this->assertSame(self::XUID, $account->provider_user_id);
        Queue::assertPushed(SyncXboxLibrary::class, 1);

        // Spent: the same code does not work twice.
        $this->confirm()->assertStatus(422);
    }

    public function test_asking_again_gives_the_same_code(): void
    {
        $this->member();

        $this->assertSame($this->askForACode(), $this->askForACode());
    }

    public function test_a_bio_without_this_members_code_is_refused(): void
    {
        $this->member();
        $this->askForACode();

        foreach (['', 'TP-NOTMINE'] as $this->bio) {
            $this->confirm()->assertStatus(422);
        }

        $this->assertSame(0, ConnectedAccount::count());
    }

    public function test_an_unreachable_xbox_is_not_reported_as_a_missing_code(): void
    {
        $this->member();
        $this->askForACode();
        $this->down = true;

        // 503, not 422: editing the bio again cannot help, and telling them the
        // code is missing sends them to do exactly that.
        $this->confirm()->assertStatus(503);
    }

    public function test_a_proven_gamertag_cannot_be_taken_by_somebody_else(): void
    {
        $this->row(User::factory()->create(), true);
        $this->member();

        $this->postJson('/api/v1/connected-accounts/xbox/connect', ['gamertag' => 'RespawnBA'])->assertStatus(409);
    }

    public function test_the_real_owner_takes_it_back_from_somebody_who_only_typed_it(): void
    {
        $squatter = $this->row(User::factory()->create(), false);
        $owner = $this->member();
        $this->bio = $this->askForACode();

        $this->confirm()->assertOk();

        $this->assertNull($squatter->fresh());
        $this->assertSame($owner->id, ConnectedAccount::where('provider_user_id', self::XUID)->sole()->user_id);
    }

    public function test_an_old_unproven_gamertag_is_not_shown_and_not_imported(): void
    {
        $user = $this->member();
        $row = $this->row($user, false);

        $this->postJson("/api/v1/connected-accounts/{$row->id}/sync")->assertStatus(422);
        $this->artisan('platforms:resync', ['--force' => true])->assertSuccessful();
        Queue::assertNothingPushed();

        $this->assertSame(0, ConnectedAccount::proven()->count());

        $row->update(['metadata' => ['verified_at' => now()->toIso8601String()]]);
        $this->assertSame(1, ConnectedAccount::proven()->count());
    }
}
