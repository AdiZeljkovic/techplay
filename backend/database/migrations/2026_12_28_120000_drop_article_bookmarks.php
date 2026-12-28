<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/**
 * Articles lost their Save button: there was never a page that listed what had
 * been saved. Forward only — dump the database before running it on production.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('article_bookmarks');
    }

    public function down(): void
    {
        // What was saved is in the dump, not here.
    }
};
