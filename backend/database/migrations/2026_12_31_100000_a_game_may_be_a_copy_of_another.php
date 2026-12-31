<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The same game is in the catalogue twice when the August import and a store
 * each brought it: `caaahr` and `caaahr-2`, three of `planet-zoo-2`. Of the
 * game pages Google was offered on 31 Dec 2026, thirty-one repeated another's
 * description word for word.
 *
 * `games:mark-copies` writes here the id of the page that stays. A marked game
 * keeps its page and is not offered to Google. Nothing is merged or deleted,
 * and clearing the column undoes it.
 */
return new class extends Migration
{
    /** In one transaction the new column would keep readers off the table while the index is built. */
    public $withinTransaction = false;

    public function up(): void
    {
        Schema::table('games', function (Blueprint $table) {
            $table->unsignedBigInteger('copy_of')->nullable();
        });

        // A few dozen rows of three hundred thousand, asked for by every file of games in the sitemap.
        DB::statement('CREATE INDEX games_copies_idx ON games (slug) WHERE copy_of IS NOT NULL');
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS games_copies_idx');
        Schema::table('games', function (Blueprint $table) {
            $table->dropColumn('copy_of');
        });
    }
};
