<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Members score a game out of ten, as the reviews on the site always have.
 *
 * It was one to five, so every score already given doubles: five stars is a
 * ten. `updated_at` stays as it was, because nobody changed their mind.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('game_ratings')->update(['rating' => DB::raw('rating * 2')]);
    }

    public function down(): void
    {
        // An odd score has no half star to go back to, so it rounds up.
        DB::table('game_ratings')->update(['rating' => DB::raw('(rating + 1) / 2')]);
    }
};
