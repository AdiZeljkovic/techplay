<?php

namespace Tests\Feature;

use App\Filament\Resources\QuestResource\Pages\CreateQuest;
use App\Filament\Resources\QuestResource\Pages\ListQuests;
use App\Models\Quest;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * The quest screens, opened the way a browser does, because a resource class
 * that loads is not the same as a table that renders.
 */
class EconomyAdminTest extends TestCase
{
    use RefreshDatabase;

    private function actAsAdmin(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $admin = User::factory()->create();
        $admin->assignRole('Super Admin');
        $this->actingAs($admin->fresh());

        Filament::setCurrentPanel(Filament::getPanel('admin'));
    }

    public function test_a_quest_can_be_listed_and_created(): void
    {
        $this->actAsAdmin();

        $quest = Quest::create([
            'name' => 'Add three games',
            'description' => 'Add three games to your collection.',
            'type' => 'weekly',
            'criteria_type' => 'game_added',
            'criteria_value' => 3,
            'xp_reward' => 50,
            'is_active' => true,
        ]);

        Livewire::test(ListQuests::class)
            ->assertOk()
            ->loadTable()
            // Newest first — the seeders leave two dozen behind, and without a
            // default sort a freshly created quest opens on page three.
            ->assertCanSeeTableRecords([$quest]);

        Livewire::test(CreateQuest::class)->assertOk();
    }
}
