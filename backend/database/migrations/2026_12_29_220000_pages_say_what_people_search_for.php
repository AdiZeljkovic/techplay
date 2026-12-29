<?php

use App\Http\Controllers\SitemapController;
use App\Models\PageSeo;
use App\Models\SiteSetting;
use Illuminate\Database\Migrations\Migration;

/**
 * Titles and descriptions in the words people type, and one robots.txt group.
 *
 * The share pair is cleared rather than copied: with it empty a share card reads
 * the title and description, so an editor changes one text and not two. The
 * keywords go for the same reason nobody has read them since 2009.
 *
 * Nothing to undo: the texts before these described tests the site never ran.
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach (require database_path('data/page_seo.php') as $path => $row) {
            PageSeo::updateOrCreate(['page_path' => $path], [
                'page_name' => $row[0],
                'meta_title' => $row[1],
                'meta_description' => $row[2],
                'meta_keywords' => [],
                'og_title' => null,
                'og_description' => null,
                // Every review, no filter: the same list as /reviews under a second address.
                'canonical_url' => $path === '/reviews/latest' ? rtrim((string) config('app.site_url'), '/').'/reviews' : null,
                'is_noindex' => $row[3] ?? false,
            ]);
            PageSeo::forgetCache($path);
        }

        SiteSetting::set('seo_robots_txt_content', SitemapController::ROBOTS);
    }

    public function down(): void {}
};
