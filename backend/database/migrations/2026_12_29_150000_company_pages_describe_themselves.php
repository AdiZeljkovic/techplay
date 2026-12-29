<?php

use App\Models\PageSeo;
use App\Services\CacheService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * What the company pages say about themselves in search results, and three help
 * answers that were not true.
 *
 * The rows promised a "2026 media kit", "hardware-integrated benchmarks",
 * "company registration details" and a reply within 24 hours, and counted
 * 140,000 games when there are more than twice as many. None of it was on the
 * pages. `/support` still introduced itself on social networks as a technical
 * help centre: the September correction fixed the title and left `og_title`.
 *
 * The help answer about cookies described a banner of our own that was removed
 * on 20 September 2026, and the two about supporters priced the tiers in
 * dollars and explained how to stop a subscription that is not on offer.
 *
 * `PageSeoSeeder` carries the same titles, so a re-seed does not bring the old
 * ones back.
 */
return new class extends Migration
{
    /** @var array<string, array{0: string, 1: string}> */
    private const PAGES = [
        '/about' => [
            'About TechPlay: Independent Games and Hardware Site',
            'TechPlay is an independent games and hardware site from Sarajevo. Meet the writers, see how we work and who pays for it.',
        ],
        '/contact' => [
            'Contact TechPlay: News Tips, Press and Support',
            'Send a news tip, report a mistake, ask about advertising or get help with your account. We normally answer within two working days.',
        ],
        '/marketing' => [
            'Advertise on TechPlay: Formats and Partnerships',
            'Display ads, sponsored stories, video and giveaways on TechPlay, kept separate from what our editors write. See the formats and ask for a quote.',
        ],
        '/rating-system' => [
            'How TechPlay Scores Games: Our Rating System',
            'What every TechPlay score from 1 to 10 means, the five things each review is scored on, and who decides the final number.',
        ],
        '/support' => [
            'Support TechPlay: What Your Money Pays For',
            'TechPlay has no publisher behind it. See what reader support pays for, what each tier includes and how payment works.',
        ],
        '/impressum' => [
            'Impressum: Publisher, Editors and Contacts | TechPlay',
            'Who publishes TechPlay, who writes it and how to reach us. Publisher, editors, contacts and legal documents.',
        ],
        '/privacy' => [
            'Privacy Policy | TechPlay',
            'What TechPlay collects, why we need it, how long we keep it and how to download or delete your data yourself.',
        ],
        '/terms' => [
            'Terms of Service | TechPlay',
            'The rules for using TechPlay in plain English: your account, what you post, connected games, giveaways, supporter tiers and the shop.',
        ],
        '/cookies' => [
            'Cookie Policy | TechPlay',
            'Every cookie TechPlay uses, what it does and how long it lasts. Change your choice or block cookies in your browser.',
        ],
    ];

    public function up(): void
    {
        foreach (self::PAGES as $path => [$title, $description]) {
            DB::table('page_seo')->where('page_path', $path)->update([
                'meta_title' => $title,
                'meta_description' => $description,
                'og_title' => $title,
                'og_description' => $description,
                'updated_at' => now(),
            ]);

            PageSeo::forgetCache($path);
        }

        foreach (require database_path('seeders/data/help-articles-7-company.php') as $slug => $fields) {
            DB::table('help_articles')->where('slug', $slug)->update([...$fields, 'updated_at' => now()]);
            Cache::forget(CacheService::articleShowKey('help', $slug));
        }

        CacheService::forgetListings('help');
    }

    public function down(): void
    {
        // The old wording was not true, so there is nothing worth restoring.
    }
};
