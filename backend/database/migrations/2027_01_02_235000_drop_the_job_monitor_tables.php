<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/**
 * The Jobs page and its plugin went on 2 January 2027 and nothing has written
 * here since. What fails in the queue is in `failed_jobs` and in GlitchTip.
 *
 * Dropped by hand on the live server the same evening, so this finds nothing
 * there; it keeps every other copy of the database the same.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('queue_monitor_failure_groups');
        Schema::dropIfExists('queue_monitors');
    }

    /** A history of background jobs is not worth rebuilding an empty shell for. */
    public function down(): void {}
};
