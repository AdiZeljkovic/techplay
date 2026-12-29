<?php

namespace Tests\Feature;

use App\Models\MailTemplate;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/** The wording of the account mail: who may change it, and that it can never stop a mail. */
class MailDeskTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_admin_screen_opens_for_an_admin_only(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (['Super Admin' => 200, 'Editor-in-Chief' => 403, 'Journalist' => 403, 'Moderator' => 403] as $role => $status) {
            $staff = User::factory()->create(['email_verified_at' => now()]);
            $staff->assignRole($role);

            $this->actingAs($staff->fresh())->get('/admin/mail-templates')->assertStatus($status);
        }
    }

    public function test_the_mail_still_goes_out_when_a_template_is_missing_or_off(): void
    {
        /*
         * The reason the whole template layer is safe to have at all: nothing
         * in it can stop a mail. The worst an empty table can do is nothing.
         */
        $this->assertSame(
            'Confirm your email — TechPlay',
            MailTemplate::value('verify-email', 'subject', 'Confirm your email — TechPlay')
        );

        MailTemplate::create([
            'key' => 'verify-email',
            'name' => 'x',
            'subject' => 'Edited subject',
            'is_active' => false,
        ]);

        $this->assertSame(
            'Confirm your email — TechPlay',
            MailTemplate::value('verify-email', 'subject', 'Confirm your email — TechPlay'),
            'a template switched off falls back to the code'
        );
    }

    public function test_a_template_fills_in_the_names_it_was_given(): void
    {
        MailTemplate::create([
            'key' => 'verify-email',
            'name' => 'x',
            'subject' => 'Welcome {{ name }}',
            'is_active' => true,
        ]);

        $this->assertSame(
            'Welcome Ada',
            MailTemplate::value('verify-email', 'subject', 'fallback', ['name' => 'Ada'])
        );
    }
}
