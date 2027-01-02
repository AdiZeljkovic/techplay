<?php

namespace Tests\Feature;

use App\Filament\Pages\Settings;
use App\Mail\ContactFormMessage;
use App\Models\PageSeo;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\RevalidationService;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Defer\DeferredCallbackCollection;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * What is saved under Settings is what the site prints.
 */
class SettingsReachTheSiteTest extends TestCase
{
    use RefreshDatabase;

    /** Every field the page will not be saved without. */
    public const FILLED = [
        'site_name' => 'TechPlay',
        'footer_text' => 'News and reviews.',
        'seo_meta_description' => 'Gaming news and reviews.',
        'email_editorial' => 'desk@example.test',
        'email_marketing' => 'ads@example.test',
        'email_support' => 'help@example.test',
        'email_privacy' => 'privacy@example.test',
        'contact_form_to' => 'owner@example.test',
        'newsroom' => 'Sarajevo, Bosnia and Herzegovina',
        'seo_organization_legal_name' => 'Example LLC',
        'seo_organization_founding_year' => '2021',
        'seo_address_street' => '1 Main St',
        'seo_address_city' => 'Sheridan',
        'seo_address_country' => 'US',
        'discord_url' => 'https://discord.gg/example',
        'seo_twitter_card_type' => 'summary_large_image',
        'seo_organization_type' => 'NewsMediaOrganization',
    ];

    private const MIGRATION = 'migrations/2027_01_02_230000_settings_say_what_the_new_site_says.php';

    private function page()
    {
        if (! auth()->check()) {
            $this->seed(RolesAndPermissionsSeeder::class);
            app(PermissionRegistrar::class)->forgetCachedPermissions();
            $admin = User::factory()->create(['role' => 'admin']);
            $admin->assignRole('Super Admin');
            $this->actingAs($admin->fresh());
        }

        Filament::setCurrentPanel(Filament::getPanel('admin'));

        return Livewire::test(Settings::class);
    }

    public function test_a_saved_value_is_what_the_site_is_given(): void
    {
        $this->getJson('/api/v1/settings')->assertOk();

        $this->page()->fillForm([...self::FILLED, 'phone' => '+387 62 000 000'])->call('save')->assertHasNoFormErrors();

        $this->getJson('/api/v1/settings')
            ->assertOk()
            ->assertJsonFragment(['phone' => '+387 62 000 000', 'email_editorial' => 'desk@example.test'])
            ->assertJsonMissing(['contact_form_to' => 'owner@example.test']);
    }

    public function test_the_contact_form_writes_to_the_address_set(): void
    {
        Mail::fake();
        SiteSetting::set('contact_form_to', 'owner@example.test');

        $this->postJson('/api/v1/contact', [
            'name' => 'Reader', 'email' => 'reader@example.com', 'subject' => 'A tip', 'message' => 'There is a story here worth reading.',
        ])->assertSuccessful();

        Mail::assertSent(ContactFormMessage::class, fn ($mail) => $mail->hasTo('owner@example.test'));
    }

    public function test_the_site_is_told_once_however_much_was_changed(): void
    {
        $this->mock(RevalidationService::class)->shouldReceive('revalidatePaths')->once()
            ->withArgs(fn (array $paths, array $tags) => $tags === ['settings']);

        SiteSetting::set('phone', '1');
        SiteSetting::set('newsroom', 'Mostar, Bosnia and Herzegovina');

        app(DeferredCallbackCollection::class)->invoke();
    }

    public function test_only_what_was_changed_is_written(): void
    {
        $this->page()->fillForm(self::FILLED)->call('save')->assertHasNoFormErrors();
        SiteSetting::query()->update(['updated_at' => now()->subDay()]);

        $this->page()->fillForm(['newsroom' => 'Mostar, Bosnia and Herzegovina'])->call('save')->assertHasNoFormErrors();

        $this->assertSame(['newsroom'], SiteSetting::where('updated_at', '>', now()->subHour())->pluck('key')->all());
    }

    public function test_a_picture_whose_file_is_gone_stays_named(): void
    {
        Storage::fake('public');
        SiteSetting::set('seo_organization_logo', 'seo/gone.png');

        $this->page()->fillForm(self::FILLED)->call('save')->assertHasNoFormErrors();

        $this->assertSame('seo/gone.png', SiteSetting::get('seo_organization_logo'));
    }

    public function test_robots_cannot_close_the_site_to_google(): void
    {
        $page = $this->page()->fillForm([...self::FILLED, 'seo_robots_txt_content' => "User-agent: *\nDisallow: /"])->call('save');
        $page->assertHasFormErrors(['seo_robots_txt_content']);

        $page->fillForm(['seo_robots_txt_content' => "User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow: /settings"])
            ->call('save')->assertHasNoFormErrors();
    }

    public function test_an_address_on_another_site_is_refused(): void
    {
        $this->page()->fillForm([...self::FILLED, 'facebook_url' => 'https://example.com/techplay'])
            ->call('save')->assertHasFormErrors(['facebook_url']);
    }

    public function test_pages_drop_the_old_designs_picture_and_keep_their_own(): void
    {
        PageSeo::create(['page_path' => '/old', 'page_name' => 'Old', 'og_image' => 'seo/01KG0S1VDYPN8F3BR5NVQG7EK3.png']);
        PageSeo::create(['page_path' => '/own', 'page_name' => 'Own', 'og_image' => 'seo/01KZ0000000000000000000000.png']);

        (require database_path('migrations/2027_01_02_231000_shared_links_show_the_new_picture.php'))->up();

        $this->assertNull(PageSeo::where('page_path', '/old')->value('og_image'));
        $this->assertNotNull(PageSeo::where('page_path', '/own')->value('og_image'));
    }

    public function test_the_migration_fills_what_is_empty_and_leaves_the_rest(): void
    {
        Storage::fake('public');
        SiteSetting::set('phone', '+1 555 000 0000');
        SiteSetting::set('discord_url', '');
        SiteSetting::set('seo_organization_logo', 'seo/01KG0Q1KVPEHR42EWWKNWVT206.png');
        SiteSetting::set('seo_og_image_default', 'seo/mine.png');

        (require database_path(self::MIGRATION))->up();

        $this->assertSame('+1 555 000 0000', SiteSetting::get('phone'));
        $this->assertStringStartsWith('https://discord.gg/', SiteSetting::get('discord_url'));
        $this->assertSame('seo/techplay-logo.png', SiteSetting::get('seo_organization_logo'));
        $this->assertSame('seo/mine.png', SiteSetting::get('seo_og_image_default'));
        Storage::disk('public')->assertExists('seo/techplay-logo.png');
        Storage::disk('public')->assertMissing('seo/techplay-share.jpg');
    }
}
