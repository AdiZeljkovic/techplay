<?php

namespace Tests\Feature;

use App\Filament\Resources\UserResource\Pages\EditUser;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Who may change whom on the Users screen.
 *
 * Found in the review of 30 Dec 2026. The screen is open to everybody with
 * `manage users`, which the seeder gives to Editor-in-Chief on purpose — and it
 * showed that role the same form an administrator gets. So an Editor-in-Chief
 * could tick Super Admin on their own account, or set the owner's password and
 * sign in as them. Nothing was logged as wrong, because nothing was: the form
 * did exactly what it offered.
 *
 * The same screen has a ban switch that never wrote anything, which is the
 * other half of this file.
 */
class StaffAccountsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        Filament::setCurrentPanel(Filament::getPanel('admin'));
    }

    private function staff(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user->fresh();
    }

    public function test_an_editor_in_chief_is_not_offered_roles_and_cannot_send_them(): void
    {
        $chief = $this->staff('Editor-in-Chief');
        $this->actingAs($chief);

        Livewire::test(EditUser::class, ['record' => $chief->getRouteKey()])
            ->assertFormFieldHidden('roles')
            ->fillForm(['roles' => [Role::findByName('Super Admin')->getKey()]])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertFalse($chief->fresh()->hasRole('Super Admin'), 'An Editor-in-Chief made themselves Super Admin.');
        $this->assertTrue($chief->fresh()->hasRole('Editor-in-Chief'), 'Saving the form took away the role the editor had.');
    }

    public function test_an_editor_in_chief_cannot_open_an_administrators_record(): void
    {
        $owner = $this->staff('Super Admin');
        $this->actingAs($this->staff('Editor-in-Chief'));

        Livewire::test(EditUser::class, ['record' => $owner->getRouteKey()])->assertForbidden();
    }

    public function test_an_editor_in_chief_still_edits_a_member(): void
    {
        $member = User::factory()->create(['name' => 'Before']);
        $this->actingAs($this->staff('Editor-in-Chief'));

        Livewire::test(EditUser::class, ['record' => $member->getRouteKey()])
            ->fillForm(['name' => 'After'])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame('After', $member->fresh()->name);
    }

    public function test_an_administrator_still_assigns_roles(): void
    {
        $member = User::factory()->create();
        $this->actingAs($this->staff('Super Admin'));

        Livewire::test(EditUser::class, ['record' => $member->getRouteKey()])
            ->assertFormFieldVisible('roles')
            ->fillForm(['roles' => [Role::findByName('Journalist')->getKey()]])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertTrue($member->fresh()->hasRole('Journalist'));
    }

    /**
     * The switch could be turned on and saved without an error, and the member
     * carried on: none of the three columns is fillable, and the screen saved
     * by mass assignment.
     */
    public function test_a_ban_is_written_shown_and_lifted(): void
    {
        $member = User::factory()->create();
        $this->actingAs($this->staff('Super Admin'));

        Livewire::test(EditUser::class, ['record' => $member->getRouteKey()])
            ->fillForm(['is_banned' => true, 'ban_reason' => 'Spam in the comments'])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertTrue($member->fresh()->is_banned, 'The ban was saved without an error and without a ban.');
        $this->assertSame('Spam in the comments', $member->fresh()->ban_reason);
        $this->assertTrue($member->fresh()->isCurrentlyBanned());

        // The columns are hidden from serialisation, so the form has to be
        // told: opened again, it used to show nobody banned.
        Livewire::test(EditUser::class, ['record' => $member->getRouteKey()])
            ->assertFormSet(['is_banned' => true, 'ban_reason' => 'Spam in the comments'])
            ->fillForm(['is_banned' => false])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertFalse($member->fresh()->is_banned);
        $this->assertNull($member->fresh()->ban_reason);
    }
}
