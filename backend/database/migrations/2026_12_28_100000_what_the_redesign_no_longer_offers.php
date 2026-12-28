<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The redesign is the whole offer from here on, so what it does not have goes:
 * the forum, the WoW analyzer, the leaderboard, bounty and the rewards store,
 * customizations, seasons, journal sessions, recognitions, The Last Disc and
 * the ads managed from the admin.
 *
 * One way only. The rows are gone with the tables, so take a dump before
 * running this anywhere that holds real ones.
 */
return new class extends Migration
{
    /** Children before parents: PostgreSQL refuses to drop a table something still points at. */
    private const TABLES = [
        'poll_votes', 'poll_options', 'polls',
        'post_reactions', 'thread_bookmarks', 'thread_reads', 'thread_upvotes', 'thread_watchers',
        'posts', 'threads', 'taggables', 'tags',
        'wow_analysis_history', 'wow_analyses', 'user_wow_characters',
        'reputation_snapshots',
        'last_disc_votes', 'last_disc_signatures',
        'bounty_transactions', 'reward_redemptions', 'reward_items',
        'user_customizations', 'customizations',
        'session_suggestions', 'gaming_moments', 'play_sessions',
        'user_recognitions', 'ad_campaigns',
        'seasons',
    ];

    public function up(): void
    {
        $this->keepWhatWasPaid();
        $this->removeRows();

        if (Schema::hasColumn('quests', 'season_id')) {
            Schema::table('quests', fn (Blueprint $table) => $table->dropForeign(['season_id']));
        }

        $this->dropColumns('quests', ['season_id', 'bounty_reward']);
        $this->dropColumns('users', ['bounty_balance', 'forum_reputation', 'post_color', 'forum_last_read_at', 'dna_score']);
        $this->dropColumns('categories', ['rules', 'visibility']);
        $this->dropColumns('user_games', ['showcase_order']);

        foreach (self::TABLES as $table) {
            Schema::dropIfExists($table);
        }
    }

    /**
     * The bounty ledger was also what stopped a finished game, a review or an
     * article from paying twice. Those marks outlive it.
     */
    private function keepWhatWasPaid(): void
    {
        if (! Schema::hasTable('reward_marks')) {
            Schema::create('reward_marks', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('reference');
                $table->timestamps();
                $table->unique(['user_id', 'reference']);
            });
        }

        if (! Schema::hasTable('bounty_transactions')) {
            return;
        }

        $paid = DB::table('bounty_transactions')
            ->join('users', 'users.id', '=', 'bounty_transactions.user_id')
            ->whereNotNull('bounty_transactions.reference')
            ->groupBy('bounty_transactions.user_id', 'bounty_transactions.reference')
            ->selectRaw('bounty_transactions.user_id, bounty_transactions.reference, MIN(bounty_transactions.created_at), MIN(bounty_transactions.created_at)');

        DB::table('reward_marks')->insertUsing(['user_id', 'reference', 'created_at', 'updated_at'], $paid);
    }

    /** Rows in tables that stay, pointing at things that do not. */
    private function removeRows(): void
    {
        $quests = DB::table('quests')
            ->where(function ($query) {
                $query->whereIn('criteria_type', ['session_logged', 'forum_post', 'thread_started']);

                if (Schema::hasColumn('quests', 'season_id')) {
                    $query->orWhereNotNull('season_id');
                }
            })
            ->pluck('id');

        DB::table('quest_progress')->whereIn('quest_id', $quests)->delete();
        DB::table('quests')->whereIn('id', $quests)->delete();

        // Whoever earned one keeps it; nobody new is sent after it.
        DB::table('achievements')
            ->whereIn('criteria_type', ['posts_count', 'threads_count', 'solutions_count', 'long_posts', 'thread_upvotes_received', 'reputation'])
            ->update(['is_hidden' => true]);

        // Nor after these: no screen takes PC specs or handles any more, and
        // Discord fills in the one handle there is.
        DB::table('achievements')
            ->where(fn ($query) => $query->where('criteria_type', 'pc_specs')
                ->orWhere(fn ($handles) => $handles->where('criteria_type', 'gamertags')->where('criteria_value', '>', 1)))
            ->update(['is_hidden' => true]);

        // Two monthly quests still call themselves seasonal.
        DB::table('quests')->where('name', 'Season Grind')->update(['name' => 'Five Finished', 'description' => 'Complete 5 games this month.']);
        DB::table('quests')->where('name', 'Season Curator')->update(['name' => 'Three Lists', 'description' => 'Publish 3 game lists this month.']);

        $gone = ['App\Models\Thread', 'App\Models\Post', 'App\Models\User'];
        DB::table('comments')->whereIn('commentable_type', $gone)->delete();
        DB::table('reports')->whereIn('reportable_type', $gone)->delete();

        DB::table('notifications')->whereIn('type', [
            'App\Notifications\ForumReplyNotification',
            'App\Notifications\MentionNotification',
            'App\Notifications\ThreadWatchNotification',
            'App\Notifications\RecognitionNotification',
            'App\Notifications\FounderBadgeNotification',
        ])->delete();

        $tasks = DB::table('giveaway_tasks')->where('type', 'forum_post')->pluck('id');
        DB::table('giveaway_task_completions')->whereIn('task_id', $tasks)->delete();
        DB::table('giveaway_tasks')->whereIn('id', $tasks)->delete();

        // The threads hold a key to their board, so they go before it.
        foreach (['poll_votes', 'poll_options', 'polls', 'post_reactions', 'thread_bookmarks', 'thread_reads', 'thread_upvotes', 'thread_watchers', 'posts', 'threads'] as $table) {
            if (Schema::hasTable($table)) {
                DB::table($table)->delete();
            }
        }

        $boards = DB::table('categories')->where('type', 'forum')->pluck('id');
        DB::table('categories')->whereIn('parent_id', $boards)->update(['parent_id' => null]);
        DB::table('categories')->whereIn('id', $boards)->delete();

        foreach (['/forum', '/leaderboard', '/wow-analyzer', '/last-disc', '/frontiers', '/tools', '/roadmap', '/rewards', '/social'] as $path) {
            DB::table('page_seo')->where('page_path', $path)->orWhere('page_path', 'like', $path.'/%')->delete();
        }

        foreach (DB::table('support_tiers')->get(['id', 'features']) as $tier) {
            $features = json_decode((string) $tier->features, true) ?: [];
            $kept = array_values(array_diff($features, ['Access to supporter-only forum']));

            if ($kept !== $features) {
                DB::table('support_tiers')->where('id', $tier->id)->update(['features' => json_encode($kept)]);
            }
        }

        DB::table('permissions')->where('name', 'moderate forum')->update(['name' => 'moderate comments']);
        app('cache')->forget('spatie.permission.cache');
    }

    /** SQLite refuses to drop a column while an index still reads it. */
    private function dropColumns(string $table, array $columns): void
    {
        $columns = array_values(array_filter($columns, fn ($column) => Schema::hasColumn($table, $column)));

        foreach (Schema::getIndexes($table) as $index) {
            if (! $index['primary'] && array_intersect($index['columns'], $columns)) {
                Schema::table($table, fn (Blueprint $blueprint) => $blueprint->dropIndex($index['name']));
            }
        }

        if ($columns) {
            Schema::table($table, fn (Blueprint $blueprint) => $blueprint->dropColumn($columns));
        }
    }

    public function down(): void
    {
        // Nothing to go back to: the rows left with the tables.
    }
};
