<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The article lists ask "how many read this one" for every row, and sorting by
 * it asks for every article. By address alone, since the question is all time.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('analytics_daily_breakdowns', function (Blueprint $table) {
            $table->index(['value', 'kind'], 'analytics_breakdown_value');
        });
    }

    public function down(): void
    {
        Schema::table('analytics_daily_breakdowns', function (Blueprint $table) {
            $table->dropIndex('analytics_breakdown_value');
        });
    }
};
