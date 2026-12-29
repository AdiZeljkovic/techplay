<?php

namespace Database\Seeders;

use App\Models\SiteSetting;
use Illuminate\Database\Seeder;

class SeoSettingsSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            // ============================================
            // CORE SITE IDENTITY
            // ============================================
            'site_name' => 'TechPlay',
            'seo_title_separator' => '|',

            // ============================================
            // DEFAULT METADATA (Homepage)
            // ============================================
            'seo_meta_description' => 'TechPlay is your trusted source for gaming news, in-depth game reviews, hardware benchmarks, PC build guides, and esports coverage. Join our community of passionate gamers.',

            // Primary Keywords (research-backed, high-volume, low-medium competition)

            // ============================================
            // SOCIAL / OPEN GRAPH
            // ============================================
            'seo_twitter_card_type' => 'summary_large_image',
            'seo_social_twitter' => '@TechPlayGG',

            // ============================================
            // INDEXNOW (Generate a random key)
            // ============================================
            'seo_indexnow_key' => 'tp'.bin2hex(random_bytes(16)),

            // ============================================
            // ORGANIZATION SCHEMA (for rich snippets)
            // ============================================
            'seo_organization_name' => 'TechPlay',
            'seo_organization_legal_name' => 'Futura Digital LLC',
            'seo_organization_founding_year' => '2021',
            'seo_address_street' => '75 E 3rd St, Ste 7',
            'seo_address_city' => 'Sheridan',
            'seo_address_postal' => '82801',
            'seo_address_country' => 'US',

            // ============================================
            // ROBOTS / INDEXING
            // ============================================

            // ============================================
            // VERIFICATION TAGS
            // ============================================
            // 'seo_google_verification' => '', // Set after GSC setup
            // 'seo_bing_verification' => '',   // Set after Bing Webmaster setup
        ];

        foreach ($settings as $key => $value) {
            SiteSetting::updateOrCreate(
                ['key' => $key],
                ['value' => $value]
            );
        }

        $this->command->info('✅ SEO Settings seeded successfully!');
        $this->command->info('📌 IndexNow Key: '.$settings['seo_indexnow_key']);
    }
}
