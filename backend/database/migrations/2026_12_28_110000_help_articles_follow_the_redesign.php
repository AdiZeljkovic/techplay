<?php

use App\Services\CacheService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Help pages about what is gone go with it, and the rest stop mentioning it.
 *
 * A sentence the desk has rewritten since is left alone and logged: this
 * changes what it recognises and never overwrites somebody's edit.
 */
return new class extends Migration
{
    public function up(): void
    {
        $data = require database_path('seeders/data/help-articles-6-redesign.php');

        DB::table('help_articles')->whereIn('slug', $data['removed'])->delete();

        foreach ($data['categories'] as $slug => $fields) {
            DB::table('help_categories')->where('slug', $slug)->update($fields);
        }

        $slugs = array_unique([...array_keys($data['replace']), ...array_keys($data['set'])]);

        foreach (DB::table('help_articles')->whereIn('slug', $slugs)->get() as $article) {
            $fields = $data['set'][$article->slug] ?? [];
            $content = $fields['content'] ?? str_replace("\r\n", "\n", $article->content);

            foreach ($data['replace'][$article->slug] ?? [] as $old => $new) {
                if (! str_contains($content, $old)) {
                    Log::warning('Help article was edited by hand, sentence left as it is', ['article' => $article->slug, 'sentence' => mb_substr($old, 0, 120)]);

                    continue;
                }

                $content = str_replace($old, $new, $content);
            }

            DB::table('help_articles')->where('id', $article->id)->update([...$fields, 'content' => $content, 'updated_at' => now()]);
            Cache::forget(CacheService::articleShowKey('help', $article->slug));
        }

        CacheService::forgetListings('help');
    }

    public function down(): void
    {
        // The old wording describes features that no longer exist.
    }
};
