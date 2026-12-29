<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * How far members read, what is in their PC, and twenty badges for the forum,
 * typed handles and PC specs. No screen shows or asks for any of it now.
 *
 * The badges go from whoever earned one too (19 of them, six members, counted
 * on production on 29 Dec 2026). The XP they paid stays.
 */
return new class extends Migration
{
    private const CONDITIONS = [
        'gamertags', 'pc_specs', 'posts_count', 'threads_count', 'solutions_count',
        'reputation', 'thread_upvotes_received', 'long_posts', 'special',
    ];

    public function up(): void
    {
        $badges = DB::table('achievements')->whereIn('criteria_type', self::CONDITIONS)->pluck('id');

        DB::table('trophy_case_slots')->where('source', 'techplay')
            ->whereIn('reference', $badges->map(fn ($id) => (string) $id))->delete();
        DB::table('user_achievements')->whereIn('achievement_id', $badges)->delete();
        DB::table('achievements')->whereIn('id', $badges)->delete();
        Cache::forget('achievements.catalog.v2');

        Schema::dropIfExists('article_reads');

        if (Schema::hasColumn('users', 'pc_specs')) {
            Schema::table('users', fn (Blueprint $table) => $table->dropColumn('pc_specs'));
        }

        $changes = [
            'delete-your-account-and-what-happens-to-your-data' => [
                'Your bio, tagline, location and PC specs' => 'Your bio, tagline and location',
            ],
            'achievements-and-your-trophy-case' => [
                "<h2>A few are hidden</h2>\n<p>They exist, they are unlocked the same way, and we do not list what they need. A hidden achievement you can look up is a task; one you cannot is a surprise, which is the only reason to have them.</p>\n\n" => '',
            ],
        ];

        foreach ($changes as $slug => $words) {
            $text = DB::table('help_articles')->where('slug', $slug)->value('content');

            if ($text !== null && strtr($text, $words) !== $text) {
                DB::table('help_articles')->where('slug', $slug)->update(['content' => strtr($text, $words), 'updated_at' => now()]);
            }
        }
    }

    public function down(): void
    {
        // What members had stored is gone; the empty shapes are in git.
    }
};
