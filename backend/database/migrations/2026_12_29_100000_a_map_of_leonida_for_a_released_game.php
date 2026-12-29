<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;

/**
 * The map of Leonida, for people who are playing.
 *
 * gta_locations was the pre-launch list: a thousand buildings spotted in
 * trailers. This table holds what is in the game itself (collectibles,
 * activities, crime, shops) and the same buildings, under the same keys, so
 * what someone already ticked off stays ticked.
 *
 * The rows come from a snapshot in the repository, so a deploy never waits on
 * someone else's server; gta6:map-sync keeps them fresh afterwards.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gta_map_spots', function (Blueprint $table) {
            $table->id();
            $table->string('key', 60)->unique();
            $table->string('kind', 20)->index();
            $table->string('type', 60)->default('');
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('area')->nullable();
            $table->string('real_place')->nullable();
            $table->string('edition', 20)->nullable();
            // Map units: a 1024 x 1024 square, x to the east and y to the south.
            $table->decimal('x', 8, 3);
            $table->decimal('y', 8, 3);
            $table->timestamps();
        });

        Schema::dropIfExists('gta_locations');

        if (! app()->environment('testing')) {
            Artisan::call('gta6:map-sync', ['--snapshot' => true]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('gta_map_spots');

        Schema::create('gta_locations', function (Blueprint $table) {
            $table->id();
            $table->string('gtadb_key', 10)->unique();
            $table->string('name');
            $table->decimal('game_x', 12, 4)->nullable();
            $table->decimal('game_y', 12, 4)->nullable();
            $table->decimal('lat', 10, 7)->nullable();
            $table->decimal('lng', 10, 7)->nullable();
            $table->text('real_address')->nullable();
            $table->json('categories');
            $table->boolean('is_unconfirmed')->default(false);
            $table->timestamps();

            $table->index(['lat', 'lng']);
            $table->index('is_unconfirmed');
        });
    }
};
