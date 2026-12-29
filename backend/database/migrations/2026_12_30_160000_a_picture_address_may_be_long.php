<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Some Google accounts carry a picture address of more than 255 characters, and
 * for those people signing up ended in an error page: the row could not be
 * written. Three of them in ten days of December 2026.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->text('google_avatar')->nullable()->change();
            $table->text('discord_avatar')->nullable()->change();
        });
    }

    public function down(): void
    {
        // The column stays wide: narrowing it would cut addresses already stored.
    }
};
