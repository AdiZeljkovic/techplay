<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * `messages.receiver_id` dates from the old inbox, where every message had one
 * reader. Group chats write null there, and the column refused it: a group
 * could be made, but nobody could say anything in it. Every message sent to one
 * failed on the constraint since conversations arrived on 4 Aug 2026.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('messages', function (Blueprint $table) {
            $table->unsignedBigInteger('receiver_id')->nullable()->change();
        });
    }

    public function down(): void
    {
        // Left as it is: putting the constraint back would mean deleting every
        // group message written since.
    }
};
