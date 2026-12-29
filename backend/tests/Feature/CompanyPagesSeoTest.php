<?php

namespace Tests\Feature;

use Database\Seeders\PageSeoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * What the company pages and the help centre say about themselves in search.
 */
class CompanyPagesSeoTest extends TestCase
{
    use RefreshDatabase;

    /**
     * The company pages once promised a media kit, registration details, a
     * reply within 24 hours and 140,000 games. None of it was on them.
     */
    public function test_the_company_pages_promise_only_what_is_on_them(): void
    {
        $this->seed(PageSeoSeeder::class);

        $rows = DB::table('page_seo')->whereIn('page_path', [
            '/about', '/contact', '/marketing', '/rating-system', '/impressum', '/privacy', '/terms', '/cookies',
        ])->get();

        $this->assertCount(8, $rows);

        foreach ($rows as $row) {
            $copy = mb_strtolower($row->meta_title.' '.$row->meta_description);

            foreach (['140,000', '24 hours', 'media kit', 'registration details', 'expert', 'unbiased', '2026'] as $claim) {
                $this->assertStringNotContainsString($claim, $copy, "{$row->page_path} promises \"{$claim}\".");
            }

            $this->assertLessThanOrEqual(160, mb_strlen($row->meta_description), $row->page_path);
        }
    }

    /**
     * The help centre's own row, and the canonical that keeps it from being a
     * duplicate of itself.
     *
     * Next routes the help centre internally at `/help`, which is the path
     * `generatePageMetadata()` looks up — but the address a reader and a
     * crawler see is the subdomain. Without a canonical saying so, the two are
     * an unresolved duplicate pair and Google picks whichever it likes.
     */
    public function test_the_help_centre_has_a_row_pointing_at_its_real_address(): void
    {
        // Inserted by the migration, so no seeding here on purpose: the row has
        // to exist on production, where seeders are not run.
        $row = DB::table('page_seo')->where('page_path', '/help')->first();

        $this->assertNotNull($row, 'The /help page_seo row is missing — the migration did not run.');
        $this->assertSame(rtrim((string) config('app.help_url'), '/'), $row->canonical_url);
        $this->assertFalse((bool) $row->is_noindex);
    }
}
