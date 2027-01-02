<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The games list sorted by name or by date read all 341,000 rows first: 1.2
 * seconds a click. The first click on the date sorts oldest first and the
 * second newest first, both with the undated ones last, and one index cannot
 * serve both.
 */
return new class extends Migration
{
    /** CONCURRENTLY, so that nothing waits for it, cannot run in a transaction. */
    public $withinTransaction = false;

    private const INDEXES = [
        'games_name_idx' => 'name, id',
        'games_released_oldest_idx' => 'released, id',
        'games_released_newest_idx' => 'released DESC NULLS LAST, id DESC',
    ];

    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        foreach (self::INDEXES as $name => $columns) {
            // One that broke off half way is left behind unusable, under its name.
            if (DB::scalar('select not i.indisvalid from pg_index i join pg_class c on c.oid = i.indexrelid where c.relname = ?', [$name])) {
                DB::statement("DROP INDEX CONCURRENTLY {$name}");
            }

            DB::statement("CREATE INDEX CONCURRENTLY IF NOT EXISTS {$name} ON games ({$columns})");
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            foreach (array_keys(self::INDEXES) as $name) {
                DB::statement("DROP INDEX CONCURRENTLY IF EXISTS {$name}");
            }
        }
    }
};
