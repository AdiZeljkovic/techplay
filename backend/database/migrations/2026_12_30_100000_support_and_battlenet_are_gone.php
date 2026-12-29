<?php

use App\Models\PageSeo;
use App\Services\CacheService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Support Us and Battle.net sign-in leave the site.
 *
 * The support page sold three tiers whose benefits were never built, and nobody
 * ever bought one. Battle.net was offered on the sign-in page and used by
 * nobody. Both were counted on production on 29 Dec 2026: no row and no filled
 * column. If that has changed by the time this runs, it stops, because then
 * somebody has paid or would lose their way in.
 */
return new class extends Migration
{
    private const COLUMNS = [
        'paypal_subscription_id', 'paypal_customer_id', 'subscription_ends_at',
        'battlenet_id', 'battlenet_region', 'battletag',
    ];

    public function up(): void
    {
        $this->stopIfAnybodyUsesIt();

        Schema::dropIfExists('user_supports');
        Schema::dropIfExists('support_tiers');
        $this->dropColumns('users', self::COLUMNS);
        DB::table('user_integrations')->where('provider', 'battlenet')->delete();

        // Whoever earned one keeps it; nobody can earn it any more.
        $trophies = DB::table('achievements')->whereIn('criteria_type', ['support_tier', 'support_duration'])->pluck('id');
        $held = DB::table('user_achievements')->whereIn('achievement_id', $trophies)->distinct()->pluck('achievement_id');
        DB::table('achievements')->whereIn('id', $held)->update(['is_hidden' => true]);
        DB::table('achievements')->whereIn('id', $trophies->diff($held))->delete();

        $this->pages();
        $this->help();
    }

    private function stopIfAnybodyUsesIt(): void
    {
        if (Schema::hasTable('user_supports') && DB::table('user_supports')->exists()) {
            throw new RuntimeException('Somebody has supported the site: user_supports is not empty.');
        }

        foreach (['paypal_subscription_id', 'battlenet_id'] as $column) {
            if (Schema::hasColumn('users', $column) && DB::table('users')->whereNotNull($column)->exists()) {
                throw new RuntimeException("A member has users.{$column} filled in.");
            }
        }
    }

    private function pages(): void
    {
        DB::table('page_seo')->where('page_path', '/support')->delete();
        PageSeo::forgetCache('/support');

        $terms = 'The rules for using TechPlay in plain English: your account, what you post, connected games, giveaways and the shop.';
        DB::table('page_seo')->where('page_path', '/terms')->update([
            'meta_description' => $terms, 'og_description' => $terms, 'updated_at' => now(),
        ]);
        PageSeo::forgetCache('/terms');
    }

    private function help(): void
    {
        $gone = ['what-supporting-techplay-gives-you', 'change-or-cancel-your-support'];
        DB::table('help_articles')->whereIn('slug', $gone)->delete();

        // The slug stays: it is an address people may have kept.
        DB::table('help_categories')->where('slug', 'shop-and-supporting-us')
            ->update(['name' => 'Shop', 'description' => 'Merchandise, orders and delivery.', 'updated_at' => now()]);

        $changes = require database_path('seeders/data/help-articles-8-sign-in.php');

        foreach ($changes as $slug => $fields) {
            DB::table('help_articles')->where('slug', $slug)->update([...$fields, 'updated_at' => now()]);
        }

        // One line each in two long answers.
        foreach ([
            'register-button-is-disabled' => ['Google and Battle.net do the same.', 'Google does the same.'],
            'delete-your-account-and-what-happens-to-your-data' => ['GOG, Epic, Discord, Battle.net</li>', 'GOG, Epic, Discord</li>'],
        ] as $slug => [$was, $is]) {
            $text = DB::table('help_articles')->where('slug', $slug)->value('content');

            if ($text !== null) {
                DB::table('help_articles')->where('slug', $slug)->update(['content' => str_replace($was, $is, $text), 'updated_at' => now()]);
            }

            $gone[] = $slug;
        }

        $paypal = 'delete-your-account-and-what-happens-to-your-data';
        $text = DB::table('help_articles')->where('slug', $paypal)->value('content');

        if ($text !== null) {
            DB::table('help_articles')->where('slug', $paypal)->update(['content' => str_replace(
                '<strong>PayPal customer and subscription references stay</strong> as financial records.',
                '<strong>Shop orders stay</strong> with their PayPal reference, as financial records.',
                $text
            )]);
        }

        foreach ([...$gone, ...array_keys($changes)] as $slug) {
            Cache::forget(CacheService::articleShowKey('help', $slug));
        }

        CacheService::forgetListings('help');
    }

    /** SQLite refuses to drop a column while an index still reads it. */
    private function dropColumns(string $table, array $columns): void
    {
        $columns = array_values(array_filter($columns, fn ($column) => Schema::hasColumn($table, $column)));

        foreach (Schema::getIndexes($table) as $index) {
            if (! $index['primary'] && array_intersect($index['columns'], $columns)) {
                Schema::table($table, fn (Blueprint $blueprint) => $index['unique'] ? $blueprint->dropUnique($index['name']) : $blueprint->dropIndex($index['name']));
            }
        }

        if ($columns) {
            Schema::table($table, fn (Blueprint $blueprint) => $blueprint->dropColumn($columns));
        }
    }

    public function down(): void
    {
        // Nothing to go back to: there was nothing in either.
    }
};
