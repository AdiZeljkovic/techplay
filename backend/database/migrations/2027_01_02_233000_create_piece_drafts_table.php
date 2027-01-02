<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What is on the writing screen and not saved yet.
 *
 * Apart from `articles` and `guides` on purpose: an unfinished sentence must
 * never be able to reach a page that is out. One row a visit to the screen
 * (`token`), gone as soon as the piece is saved.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('piece_drafts', function (Blueprint $table) {
            $table->id();
            $table->string('token', 64)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 16);
            // No foreign key: it points into `articles` or `guides` by kind.
            $table->unsignedBigInteger('piece_id')->nullable();
            $table->string('title')->nullable();
            $table->longText('state');
            $table->timestamps();

            $table->index(['user_id', 'kind', 'piece_id']);
            $table->index('updated_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('piece_drafts');
    }
};
