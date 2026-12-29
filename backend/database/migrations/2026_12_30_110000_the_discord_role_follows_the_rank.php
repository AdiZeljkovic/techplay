<?php

use App\Services\CacheService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** The help answer about Discord roles, now that the bot keeps them current. */
return new class extends Migration
{
    public function up(): void
    {
        foreach (require database_path('seeders/data/help-articles-9-discord-role.php') as $slug => $fields) {
            DB::table('help_articles')->where('slug', $slug)->update([...$fields, 'updated_at' => now()]);
            Cache::forget(CacheService::articleShowKey('help', $slug));
        }

        CacheService::forgetListings('help');
    }

    public function down(): void
    {
        // Text only; the previous answer is in git.
    }
};
