<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\Gta6\LeonidaMap;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** What a member ticks off in GTA 6 follows them from one device to the next. */
class Gta6ProgressTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/v1/gta6/progress';

    public function test_a_guest_has_no_progress_here(): void
    {
        $this->getJson(self::URL)->assertUnauthorized();
        $this->postJson(self::URL, ['add' => ['p:arcade-001']])->assertUnauthorized();
    }

    public function test_two_devices_add_to_one_list(): void
    {
        $this->actingAs(User::factory()->create());

        $this->postJson(self::URL, ['add' => ['p:arcade-001', 'vehicles:cheetah']])->assertOk();
        $this->postJson(self::URL, ['add' => ['weapons:speargun', 'p:arcade-001'], 'remove' => ['vehicles:cheetah']])
            ->assertOk()
            ->assertJsonPath('data.done', ['p:arcade-001', 'weapons:speargun']);

        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.done', ['p:arcade-001', 'weapons:speargun']);
    }

    public function test_the_tally_counts_each_kind_of_place(): void
    {
        $this->actingAs(User::factory()->create());
        app(LeonidaMap::class)->store([['id' => 'safe-001', 'kind' => 'safe', 'name' => 'Safe', 'x' => 500, 'y' => 500]], []);

        $data = $this->postJson(self::URL, ['add' => ['p:safe-001', 'p:not-on-the-map-1', 'vehicles:cheetah']])->assertOk()->json('data');

        $this->assertSame(['safe' => 1], $data['kinds']);
    }

    public function test_nobody_reads_or_changes_somebody_elses(): void
    {
        $other = User::factory()->create();
        $this->actingAs($other)->postJson(self::URL, ['add' => ['p:arcade-001']])->assertOk();

        $this->actingAs(User::factory()->create())
            ->postJson(self::URL, ['remove' => ['p:arcade-001']])
            ->assertOk()
            ->assertJsonPath('data.done', []);

        $this->assertSame(1, DB::table('gta6_marks')->where('user_id', $other->id)->count());
    }

    public function test_only_ticks_are_accepted(): void
    {
        $this->actingAs(User::factory()->create())
            ->postJson(self::URL, ['add' => ['<script>']])
            ->assertUnprocessable();
    }

    public function test_it_goes_with_the_account(): void
    {
        $user = User::factory()->create(['password' => bcrypt('tajna-lozinka')]);
        $this->actingAs($user->fresh())->postJson(self::URL, ['add' => ['p:arcade-001']])->assertOk();

        $this->deleteJson('/api/v1/user/account', ['current_password' => 'tajna-lozinka'])->assertOk();

        $this->assertSame(0, DB::table('gta6_marks')->count());
    }
}
