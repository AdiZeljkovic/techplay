<?php

namespace Database\Seeders;

use App\Models\SiteSetting;
use Illuminate\Database\Seeder;

class SiteSettingSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            ['key' => 'site_name', 'value' => 'TechPlay', 'group' => 'general'],
            ['key' => 'footer_text', 'value' => 'Gaming news, scored reviews, release dates, and one library for everything you play.', 'group' => 'general'],
            ['key' => 'seo_title_separator', 'value' => '|', 'group' => 'general'],
            ['key' => 'seo_meta_description', 'value' => 'TechPlay - Gaming News, Reviews & Hardware.', 'group' => 'general'],
            ['key' => 'newsroom', 'value' => 'Sarajevo, Bosnia and Herzegovina', 'group' => 'contact'],
            ['key' => 'discord_url', 'value' => 'https://discord.gg/wPQG9gUMXH', 'group' => 'socials'],
            ['key' => 'facebook_url', 'value' => 'https://www.facebook.com/techplaygg', 'group' => 'socials'],
            ['key' => 'instagram_url', 'value' => 'https://www.instagram.com/techplay.gg/', 'group' => 'socials'],
            ['key' => 'youtube_url', 'value' => 'https://www.youtube.com/@techplay_gg', 'group' => 'socials'],
        ];

        foreach ($settings as $setting) {
            SiteSetting::updateOrCreate(
                ['key' => $setting['key']],
                $setting
            );
        }
    }
}
