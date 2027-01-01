<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * When the text of a piece last changed, apart from when its row did.
 *
 * `updated_at` moves for anything: on 28 August 2026 a maintenance run touched
 * 628 articles, and every one of them has told Google since then that it was
 * revised that day. The saved versions know better. A piece that has none was
 * never rewritten, and its column stays empty.
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach (['articles', 'guides'] as $name) {
            Schema::table($name, function (Blueprint $table): void {
                $table->timestamp('content_updated_at')->nullable();
                // Somebody read it again and it still holds. Only the newsroom sees this.
                $table->timestamp('seo_checked_at')->nullable();
                $table->json('related_phrases')->nullable();
            });
        }

        DB::table('content_versions')
            ->where('versionable_type', 'App\Models\Article')
            ->groupBy('versionable_id')
            ->selectRaw('versionable_id as id, max(created_at) as at')
            ->orderBy('versionable_id')
            ->get()
            ->each(fn (object $edit) => DB::table('articles')
                ->where('id', $edit->id)
                ->where('published_at', '<', $edit->at)
                ->update(['content_updated_at' => $edit->at]));
    }

    public function down(): void
    {
        foreach (['articles', 'guides'] as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->dropColumn(['content_updated_at', 'seo_checked_at', 'related_phrases']));
        }
    }
};
