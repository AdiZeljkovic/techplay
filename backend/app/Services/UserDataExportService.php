<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Everything we hold about one person, in one file.
 *
 * GDPR Article 20 — the right to receive your own data in a portable form.
 * Deletion has been here for a while; this is its other half, and until now
 * a request for "send me everything you have on me" could only be answered by
 * hand out of the database.
 *
 * Fifty tables carry a user id. Writing a list of the interesting ones and
 * moving on is how `gamertags` went unnoticed in the deletion routine for
 * months, so this does not do that: every user-linked table is named below
 * with a decision and a reason, and UserDataExportTest fails the moment a
 * table appears that nobody has classified. A new feature that stores
 * something about a person cannot ship without somebody deciding whether the
 * person gets it back.
 */
class UserDataExportService
{
    /**
     * Tables whose rows belong in the export, and the key they hang under.
     *
     * @var array<string, array{column: string, as: string}>
     */
    private const EXPORTED = [
        // What they wrote
        'comments' => ['column' => 'user_id', 'as' => 'comments'],
        'articles' => ['column' => 'author_id', 'as' => 'articles_written'],
        'guides' => ['column' => 'author_id', 'as' => 'guides_written'],
        'messages' => ['column' => 'sender_id', 'as' => 'messages_sent'],
        'game_list_comments' => ['column' => 'user_id', 'as' => 'list_comments'],
        'reports' => ['column' => 'user_id', 'as' => 'reports_filed'],

        // What they collected and ranked
        'user_games' => ['column' => 'user_id', 'as' => 'collection'],
        'game_lists' => ['column' => 'user_id', 'as' => 'lists'],
        'game_ratings' => ['column' => 'user_id', 'as' => 'game_ratings'],
        'collection_goals' => ['column' => 'user_id', 'as' => 'collection_goals'],
        'trophy_case_slots' => ['column' => 'user_id', 'as' => 'trophy_case'],
        'steam_achievements' => ['column' => 'user_id', 'as' => 'steam_achievements'],

        // What we sent them, and what they did with it
        'mail_campaign_recipients' => ['column' => 'user_id', 'as' => 'newsletters_received'],

        // What they marked
        'article_bookmarks' => ['column' => 'user_id', 'as' => 'article_bookmarks'],
        'comment_likes' => ['column' => 'user_id', 'as' => 'comment_likes'],
        'game_list_likes' => ['column' => 'user_id', 'as' => 'list_likes'],
        'message_reactions' => ['column' => 'user_id', 'as' => 'message_reactions'],
        'guide_votes' => ['column' => 'user_id', 'as' => 'guide_votes'],

        // Their standing and their account
        'user_achievements' => ['column' => 'user_id', 'as' => 'achievements'],
        'quest_progress' => ['column' => 'user_id', 'as' => 'quest_progress'],
        'connected_accounts' => ['column' => 'user_id', 'as' => 'connected_accounts'],
        'user_integrations' => ['column' => 'user_id', 'as' => 'integrations'],
        'user_chronicles' => ['column' => 'user_id', 'as' => 'chronicle'],
        'friendships' => ['column' => 'sender_id', 'as' => 'friend_requests_sent'],
        'conversation_participants' => ['column' => 'user_id', 'as' => 'conversations'],
        'giveaway_entries' => ['column' => 'user_id', 'as' => 'giveaway_entries'],
        'giveaway_tier_winners' => ['column' => 'user_id', 'as' => 'giveaways_won'],
        'orders' => ['column' => 'user_id', 'as' => 'orders'],
        'user_supports' => ['column' => 'user_id', 'as' => 'support_given'],

        /*
         * Guild Wars 2. The one below it matters more than it looks.
         *
         * `gw2_progress_events` is the difference between two of our reads, and
         * it is the only record of that history that will ever exist anywhere:
         * the game's API reports raid clears for the current week and world
         * bosses for the current day, with no lifetime view of either. If a
         * person takes their data and leaves, this is the part they genuinely
         * cannot get again from ArenaNet.
         */
        'gw2_accounts' => ['column' => 'user_id', 'as' => 'gw2_account'],
    ];

    /**
     * Tables reached through another exported row rather than through a user id.
     *
     * The Guild Wars 2 tables hang off `gw2_accounts`, so the column scan in
     * UserDataExportTest cannot see them — which is exactly why they are listed
     * here by hand and not left to be noticed later.
     *
     * @var array<string, array{via: string, column: string, as: string}>
     */
    private const EXPORTED_VIA = [
        'gw2_characters' => ['via' => 'gw2_accounts', 'column' => 'gw2_account_id', 'as' => 'gw2_characters'],
        'gw2_account_state' => ['via' => 'gw2_accounts', 'column' => 'gw2_account_id', 'as' => 'gw2_account_state'],
        'gw2_item_ledger' => ['via' => 'gw2_accounts', 'column' => 'gw2_account_id', 'as' => 'gw2_inventory'],
        'gw2_progress_events' => ['via' => 'gw2_accounts', 'column' => 'gw2_account_id', 'as' => 'gw2_progress_history'],
    ];

    /**
     * Columns that must never leave this machine, per table.
     *
     * The export reads with the query builder, not Eloquent, so a model's
     * `$hidden` does nothing here — `connected_accounts` and `user_integrations`
     * were both shipping `access_token` and `refresh_token` in the downloaded
     * file. Encrypted, so not immediately usable, but ciphertext of somebody's
     * Steam, Discord and Guild Wars 2 credentials is not theirs to be handed in
     * a zip, and it stays decryptable for as long as APP_KEY does.
     *
     * The person still gets the row: which provider, which display name, when it
     * was connected, when it last synced. Everything except the credential.
     *
     * @var array<string, list<string>>
     */
    private const SECRET_BY_TABLE = [
        'connected_accounts' => ['access_token', 'refresh_token'],
        'user_integrations' => ['access_token', 'refresh_token'],
    ];

    /**
     * Tables deliberately left out, and why. Nothing here is hidden from the
     * person — it is either not theirs to take, or meaningless outside this
     * database.
     *
     * @var array<string, string>
     */
    public const EXCLUDED = [
        'sessions' => 'browser sessions — expire on their own, and an old session id helps nobody',
        'reward_marks' => 'which one-off rewards were already paid; internal bookkeeping',
        'article_reads' => 'read counters, not authored content',
        'presences' => 'who was online a moment ago; transient',
        'player_signals' => 'derived scores, recomputed from the rows above',
    ];

    /**
     * Columns on `users` that never leave this machine.
     *
     * @var list<string>
     */
    private const SECRET_COLUMNS = ['password', 'remember_token'];

    /** @return array<string, mixed> */
    public function export(User $user): array
    {
        $profile = $user->fresh()->getAttributes();
        foreach (self::SECRET_COLUMNS as $column) {
            unset($profile[$column]);
        }

        $data = [];

        foreach (self::EXPORTED as $table => $spec) {
            // A table named here that the schema does not have is skipped
            // rather than fatal: the deletion routine carried four such names
            // for months and the guard is what let nobody notice.
            if (! Schema::hasTable($table) || ! Schema::hasColumn($table, $spec['column'])) {
                continue;
            }

            $rows = DB::table($table)->where($spec['column'], $user->id)->get();

            $rows = $this->withoutSecrets($table, $rows);

            if ($rows->isNotEmpty()) {
                $data[$spec['as']] = $rows;
            }
        }

        foreach (self::EXPORTED_VIA as $table => $spec) {
            if (! Schema::hasTable($table) || ! Schema::hasColumn($table, $spec['column'])) {
                continue;
            }

            $rows = DB::table($table)
                ->whereIn($spec['column'], fn ($q) => $q->select('id')->from($spec['via'])->where('user_id', $user->id))
                ->get();

            $rows = $this->withoutSecrets($table, $rows);

            if ($rows->isNotEmpty()) {
                $data[$spec['as']] = $rows;
            }
        }

        return [
            'exported_at' => now()->toIso8601String(),
            'about' => 'Everything TechPlay holds about this account. Machine-readable, as GDPR Article 20 asks for.',
            'not_included' => self::EXCLUDED,
            'profile' => $profile,
            'data' => $data,
        ];
    }

    /**
     * Drop the columns this table must not hand over.
     *
     * @param  Collection<int, object>  $rows
     * @return Collection<int, object>
     */
    private function withoutSecrets(string $table, $rows)
    {
        $secrets = self::SECRET_BY_TABLE[$table] ?? [];

        if ($secrets === []) {
            return $rows;
        }

        return $rows->map(function ($row) use ($secrets) {
            $fields = (array) $row;

            foreach ($secrets as $secret) {
                unset($fields[$secret]);
            }

            return (object) $fields;
        });
    }

    /** @return list<string> */
    public static function classifiedTables(): array
    {
        return array_merge(
            array_keys(self::EXPORTED),
            array_keys(self::EXPORTED_VIA),
            array_keys(self::EXCLUDED),
        );
    }
}
