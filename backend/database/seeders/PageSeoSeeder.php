<?php

namespace Database\Seeders;

use App\Models\PageSeo;
use Illuminate\Database\Seeder;

class PageSeoSeeder extends Seeder
{
    public function run(): void
    {
        $pages = [
            // Main content pages
            ['page_path' => '/about', 'page_name' => 'About Us', 'meta_title' => 'About TechPlay: Independent Games and Hardware Site', 'meta_description' => 'TechPlay is an independent games and hardware site from Sarajevo. Meet the writers, see how we work and who pays for it.', 'meta_keywords' => 'about TechPlay, gaming news team, Sarajevo gaming, gaming journalists, tech reviewers'],
            ['page_path' => '/contact', 'page_name' => 'Contact', 'meta_title' => 'Contact TechPlay: News Tips, Press and Support', 'meta_description' => 'Send a news tip, report a mistake, ask about advertising or get help with your account. We normally answer within two working days.', 'meta_keywords' => 'contact TechPlay, gaming news tip, advertising, partnership'],
            ['page_path' => '/marketing', 'page_name' => 'Marketing & Advertising', 'meta_title' => 'Advertise on TechPlay: Formats and Partnerships', 'meta_description' => 'Display ads, sponsored stories, video and giveaways on TechPlay, kept separate from what our editors write. See the formats and ask for a quote.', 'meta_keywords' => 'gaming advertising, gaming marketing, esports sponsorship, game promotion'],

            // Content sections
            // Two things called support, meaning opposite things: this page
            // takes donations, and the help centre lives on help.techplay.gg.
            // The row below described a support centre for eight months while
            // the page asked for money — see the 2026_09_03_100001 migration.
            // Label it "Support us" everywhere and the confusion stays fixed.
            ['page_path' => '/support', 'page_name' => 'Support us', 'meta_title' => 'Support TechPlay: What Your Money Pays For', 'meta_description' => 'No game publisher stands behind TechPlay. See what reader support pays for, what each tier includes and how payment works.', 'meta_keywords' => 'support techplay, donate, supporter tiers, independent gaming media'],
            ['page_path' => '/help', 'page_name' => 'Help centre', 'meta_title' => 'Help Centre — Answers and Troubleshooting | TechPlay', 'meta_description' => 'Answers to what we are asked most: sign-in trouble, connecting Steam, Xbox, PlayStation, GOG and Epic, how XP works, emails, and what happens to your data.', 'meta_keywords' => 'techplay help, help centre, account help, connect steam account'],

            // Legal pages
            ['page_path' => '/privacy', 'page_name' => 'Privacy Policy', 'meta_title' => 'Privacy Policy | TechPlay', 'meta_description' => 'What TechPlay collects, why we need it, how long we keep it and how to download or delete your data yourself.', 'meta_keywords' => 'privacy policy, data protection, GDPR'],
            ['page_path' => '/terms', 'page_name' => 'Terms of Service', 'meta_title' => 'Terms of Service | TechPlay', 'meta_description' => 'The rules for using TechPlay in plain English: your account, what you post, connected games, giveaways, supporter tiers and the shop.', 'meta_keywords' => 'terms of service, user agreement'],
            ['page_path' => '/cookies', 'page_name' => 'Cookie Policy', 'meta_title' => 'Cookie Policy | TechPlay', 'meta_description' => 'Every cookie TechPlay uses, what it does and how long it lasts. Change your choice or block cookies in your browser.', 'meta_keywords' => 'cookie policy, cookies usage'],
            ['page_path' => '/impressum', 'page_name' => 'Impressum', 'meta_title' => 'Impressum: Publisher, Editors and Contacts | TechPlay', 'meta_description' => 'Who publishes TechPlay, who writes it and how to reach us. Publisher, editors, contacts and legal documents.', 'meta_keywords' => 'impressum, legal notice'],
            ['page_path' => '/rating-system', 'page_name' => 'Our Rating System', 'meta_title' => 'How TechPlay Scores Games: Our Rating System', 'meta_description' => 'What every TechPlay score from 1 to 10 means, the five things each review is scored on, and who decides the final number.', 'meta_keywords' => 'game rating system, review methodology, scoring games'],
        ];

        // The front page, the sections and their categories: written once, for this and for the migration.
        foreach (require database_path('data/page_seo.php') as $path => $row) {
            $pages[] = ['page_path' => $path, 'page_name' => $row[0], 'meta_title' => $row[1], 'meta_description' => $row[2], 'meta_keywords' => [], 'og_title' => null, 'og_description' => null, 'is_noindex' => $row[3] ?? false];
        }

        foreach ($pages as $page) {
            PageSeo::updateOrCreate(
                ['page_path' => $page['page_path']],
                array_merge([
                    'og_title' => $page['meta_title'] ?? null,
                    'og_description' => $page['meta_description'] ?? null,
                    'is_noindex' => false,
                ], $page)
            );
        }

        $this->command->info('✅ Page SEO data seeded for '.count($pages).' pages!');
    }
}
