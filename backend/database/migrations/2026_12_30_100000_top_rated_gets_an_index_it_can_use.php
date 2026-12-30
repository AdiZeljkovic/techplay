<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * "Top rated" is the games list's default order, and it had no index.
 *
 * The three hub indexes of 29 Aug cover popularity, release date and the plain
 * rating. The default is none of those: it is the rating weighed by how many
 * people voted, and until now it was written with bound parameters, which no
 * index can match. Measured on the test box on 30 Dec 2026: a parallel scan of
 * all 341,000 rows and a sort, 310 ms, for every uncached page of the list.
 *
 * The expression is GameController::WEIGHED, character for character, behind
 * the same demotion of editions that leads the other three. A test compares
 * the two strings, because an index that is one space off is simply not used
 * and nothing says so.
 */
return new class extends Migration
{
    // CONCURRENTLY cannot run inside a transaction block.
    public $withinTransaction = false;

    /** Copied from GameController::index. Must stay identical to it. */
    public const DEMOTE = "(genres && ARRAY['Add-on','Compilation','Special edition']::text[])::int";

    /** Copied from GameController::WEIGHED. Must stay identical to it. */
    public const WEIGHED = '((ratings_count * NULLIF(rating, 0) + 172.5) / (ratings_count + 25))';

    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('CREATE INDEX CONCURRENTLY IF NOT EXISTS games_hub_weighed
            ON games (('.self::DEMOTE.') ASC, '.self::WEIGHED.' DESC NULLS LAST, popularity DESC NULLS LAST, id)');
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('DROP INDEX CONCURRENTLY IF EXISTS games_hub_weighed');
    }
};
