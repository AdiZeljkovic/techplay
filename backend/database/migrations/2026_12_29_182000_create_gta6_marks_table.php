<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What a member has ticked off on the GTA 6 pages: one row per thing found. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gta6_marks', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // `p:<spot>` on the map, `vehicles:<slug>` and `weapons:<slug>` in the lists.
            $table->string('mark', 120);
            $table->timestamp('created_at')->useCurrent();
            $table->primary(['user_id', 'mark']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gta6_marks');
    }
};
