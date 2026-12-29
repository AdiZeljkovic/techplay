<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Who publishes TechPlay, since when, and who holds which title.
 *
 * The organisation settings named a company that is not the publisher and a
 * founding year three years late. Both came from a seeder nobody had checked.
 *
 * The masthead also showed two editors-in-chief. There is one. The other person
 * runs the site and writes for it, so `Managing Editor` becomes a role: a title
 * with no permissions, held beside the roles that carry them, so nobody's
 * access changes.
 */
return new class extends Migration
{
    private const SETTINGS = [
        'seo_organization_legal_name' => 'Futura Digital LLC',
        'seo_organization_founding_year' => '2021',
        'seo_address_street' => '75 E 3rd St, Ste 7',
        'seo_address_city' => 'Sheridan',
        'seo_address_postal' => '82801',
        'seo_address_country' => 'US',
    ];

    public function up(): void
    {
        foreach (self::SETTINGS as $key => $value) {
            DB::table('site_settings')->where('key', $key)->update(['value' => $value, 'updated_at' => now()]);
        }

        Cache::forget('settings.all');
        Cache::forget('settings.grouped');

        $role = Role::findOrCreate('Managing Editor', 'web');
        $owner = DB::table('users')->where('username', 'adi')->value('id');

        if ($owner) {
            DB::table('model_has_roles')->insertOrIgnore([
                'role_id' => $role->id,
                'model_type' => 'App\\Models\\User',
                'model_id' => $owner,
            ]);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Role::where('name', 'Managing Editor')->where('guard_name', 'web')->first()?->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
