<?php

use App\Models\PageSeo;
use App\Services\CacheService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * "140,000+ games" was typed into the search descriptions of some twenty pages
 * and stayed there while the catalogue more than doubled. The number becomes
 * `{games}`, which PageSeo fills with the count of the day.
 */
return new class extends Migration
{
    private const TEXTS = ['meta_title', 'meta_description', 'og_title', 'og_description'];

    public function up(): void
    {
        foreach (DB::table('page_seo')->get() as $row) {
            $new = [];

            foreach (self::TEXTS as $column) {
                $text = preg_replace('/(?:\bover\s+)?\b1[34]\d,000\+?/i', '{games}', (string) $row->{$column});

                if ($text !== (string) $row->{$column}) {
                    $new[$column] = $text;
                }
            }

            // "No publisher behind it" was meant of game publishers, and read
            // as if TechPlay had none of its own.
            foreach (['meta_description', 'og_description'] as $column) {
                $text = $new[$column] ?? (string) $row->{$column};

                if (str_contains($text, 'TechPlay has no publisher behind it.')) {
                    $new[$column] = str_replace('TechPlay has no publisher behind it.', 'No game publisher stands behind TechPlay.', $text);
                }
            }

            if ($new) {
                DB::table('page_seo')->where('id', $row->id)->update([...$new, 'updated_at' => now()]);
                PageSeo::forgetCache($row->page_path);
            }
        }

        foreach (['TechPlay has no publisher behind it.', 'No publisher stands behind TechPlay.'] as $old) {
            foreach (DB::table('help_articles')->where('content', 'like', "%{$old}%")->get(['id', 'slug', 'content']) as $answer) {
                DB::table('help_articles')->where('id', $answer->id)->update([
                    'content' => str_replace($old, 'No game publisher stands behind TechPlay.', $answer->content),
                    'updated_at' => now(),
                ]);
                Cache::forget(CacheService::articleShowKey('help', $answer->slug));
            }
        }
    }

    public function down(): void
    {
        // The old figure was wrong, so there is nothing worth restoring.
    }
};
