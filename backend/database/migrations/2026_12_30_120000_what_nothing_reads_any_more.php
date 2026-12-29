<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Four tables and twenty settings that outlived the thing that read them.
 *
 * The tables were counted on production on 29 Dec 2026 and were empty. One that
 * has gained a row since is left where it is rather than dropped with it.
 */
return new class extends Migration
{
    private const TABLES = ['videos', 'faq_items', 'seo_metas', 'collection_goals'];

    private const SETTINGS = [
        'site_tagline',
        'seo_default_keywords',
        'seo_google_analytics_id',
        'seo_gtm_id',
        'seo_organization_founders',
        'seo_contact_email',
        'seo_contact_phone',
        'help_livechat_enabled',
        'help_livechat_url',
        'seo_social_facebook',
        'seo_social_instagram',
        'seo_social_youtube',
        'seo_social_discord',
        'seo_noindex_archive',
        'seo_noindex_archives',
        'seo_noindex_search',
        'seo_noindex_tags',
        'seo_noindex_categories',
        'seo_enable_sitemap',
        'seo_sitemap_include_images',
    ];

    public function up(): void
    {
        foreach (self::TABLES as $table) {
            if (Schema::hasTable($table) && DB::table($table)->doesntExist()) {
                Schema::drop($table);
            }
        }

        DB::table('site_settings')->whereIn('key', self::SETTINGS)->delete();

        Cache::forget('settings.all');
        Cache::forget('settings.grouped');
    }

    public function down(): void
    {
        // Empty tables and unread values; their last shape is in git.
    }
};
