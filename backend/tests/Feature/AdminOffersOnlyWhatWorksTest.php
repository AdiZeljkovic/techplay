<?php

namespace Tests\Feature;

use App\Filament\Pages\Settings;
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
 * What the panel, or a migration, can ask for is something the site can do: a
 * badge's condition was once one that nothing counted.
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

    public function test_the_settings_page_saves_without_the_retired_fields(): void
    {
        Livewire::test(Settings::class)
            ->assertOk()
            ->assertFormFieldDoesNotExist('help_livechat_enabled')
            ->fillForm([...SettingsReachTheSiteTest::FILLED, 'seo_social_twitter' => '@TechPlayGG'])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame('@TechPlayGG', SiteSetting::where('key', 'seo_social_twitter')->value('value'));
        $this->assertFalse(SiteSetting::where('key', 'site_tagline')->exists());
    }
}
