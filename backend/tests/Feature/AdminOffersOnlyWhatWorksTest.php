<?php

namespace Tests\Feature;

use App\Filament\Pages\Settings;
use App\Filament\Resources\AchievementResource\Pages\EditAchievement;
use App\Models\Achievement;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\AchievementService;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * The badge form offered eight conditions out of twenty, one of which nothing
 * counted: saving "Complete 10 games" meant choosing something else first.
 */
class AdminOffersOnlyWhatWorksTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $admin = User::factory()->create(['role' => 'admin']);
        $admin->assignRole('Super Admin');
        $this->actingAs($admin->fresh());
        Filament::setCurrentPanel(Filament::getPanel('admin'));
    }

    public function test_every_condition_on_offer_can_be_counted(): void
    {
        $types = array_keys(AchievementService::CONDITIONS);

        $this->assertEqualsCanonicalizing($types, array_keys(app(AchievementService::class)->currentValues(User::factory()->create(), $types)));
    }

    public function test_editing_a_badge_keeps_its_condition(): void
    {
        foreach (['games_completed', 'threads_count'] as $condition) {
            $badge = Achievement::create(['name' => $condition, 'points' => 10, 'criteria_type' => $condition, 'criteria_value' => 10]);

            Livewire::test(EditAchievement::class, ['record' => $badge->getRouteKey()])
                ->fillForm(['name' => 'Renamed '.$condition])
                ->call('save')
                ->assertHasNoFormErrors();

            $this->assertSame(['Renamed '.$condition, $condition], [$badge->fresh()->name, $badge->fresh()->criteria_type]);
        }
    }

    public function test_the_settings_page_saves_without_the_retired_fields(): void
    {
        Livewire::test(Settings::class)
            ->assertOk()
            ->assertFormFieldDoesNotExist('help_livechat_enabled')
            ->fillForm(['site_name' => 'TechPlay', 'seo_social_twitter' => '@TechPlayGG'])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame('@TechPlayGG', SiteSetting::where('key', 'seo_social_twitter')->value('value'));
        $this->assertFalse(SiteSetting::where('key', 'site_tagline')->exists());
    }
}
