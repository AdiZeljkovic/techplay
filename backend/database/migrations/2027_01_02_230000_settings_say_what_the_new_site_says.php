<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * The settings catch up with the redesign.
 *
 * Its pages carried the inboxes, the phone, the newsroom, the footer's line and
 * the Discord invite in code. They are rows now, filled with the words the pages printed,
 * so nothing on the site changes the day this runs. What does change is the
 * picture under a shared link and the logo Google is given: both were still
 * the orange gamepad of the old site.
 *
 * A value somebody has entered is left alone.
 */
return new class extends Migration
{
    private const VALUES = [
        'general' => [
            'footer_text' => 'Gaming news, scored reviews, release dates, and one library for everything you play.',
            'seo_address_region' => 'WY',
            'advertise_visits' => '200000',
        ],
        'contact' => [
            'email_editorial' => 'redakcija@techplay.gg',
            'email_marketing' => 'marketing@techplay.gg',
            'email_support' => 'support@techplay.gg',
            'email_privacy' => 'privacy@techplay.gg',
            'contact_form_to' => 'adi@techplay.gg',
            'phone' => '+387 62 574 783',
            'newsroom' => 'Sarajevo, Bosnia and Herzegovina',
        ],
        'socials' => [
            'discord_url' => 'https://discord.gg/wPQG9gUMXH',
        ],
    ];

    /** setting => [the old design's file, ours, where it goes] */
    private const PICTURES = [
        'seo_og_image_default' => ['seo/01KG0RGMA54RJCYHVAZEN0JQ77.png', 'share.jpg', 'seo/techplay-share.jpg'],
        'seo_organization_logo' => ['seo/01KG0Q1KVPEHR42EWWKNWVT206.png', 'logo.png', 'seo/techplay-logo.png'],
    ];

    public function up(): void
    {
        // A new install has no settings yet; its seeder writes them.
        if (DB::table('site_settings')->doesntExist()) {
            return;
        }

        foreach (self::VALUES as $group => $values) {
            foreach ($values as $key => $value) {
                if (blank($this->stored($key))) {
                    $this->write($key, $value, $group);
                }
            }
        }

        foreach (self::PICTURES as $key => [$old, $file, $path]) {
            if (blank($now = $this->stored($key)) || $now === $old) {
                Storage::disk('public')->put($path, file_get_contents(database_path("seeders/data/brand/{$file}")));
                $this->write($key, $path, 'general');
            }
        }

        // The organisation is called what the site is called.
        DB::table('site_settings')->where('key', 'seo_organization_name')->delete();

        Cache::forget('settings.all');
    }

    private function stored(string $key): ?string
    {
        return DB::table('site_settings')->where('key', $key)->value('value');
    }

    private function write(string $key, string $value, string $group): void
    {
        DB::table('site_settings')->upsert(
            [['key' => $key, 'value' => $value, 'type' => 'text', 'group' => $group, 'created_at' => now(), 'updated_at' => now()]],
            ['key'],
            ['value', 'group', 'updated_at'],
        );
    }

    public function down(): void
    {
        // The values are the site's own words; nothing is gained by forgetting them.
    }
};
