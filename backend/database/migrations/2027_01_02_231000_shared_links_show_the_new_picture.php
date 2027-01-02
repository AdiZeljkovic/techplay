<?php

use App\Models\PageSeo;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Every main page was shared with the orange gamepad.
 *
 * Thirty-four pages carried a picture of their own, uploaded one by one in
 * January 2026, and all of them were the same one: the old site's logo on a
 * blue circuit board. A page with no picture uses the one under Settings, so
 * these are emptied and there is one place to change it from now on.
 */
return new class extends Migration
{
    public function up(): void
    {
        $rows = DB::table('page_seo')
            ->where(fn ($query) => $query->where('og_image', 'like', 'seo/01KG0%')->orWhere('og_image', 'like', 'seo/01KG1%'))
            ->pluck('page_path', 'id');

        DB::table('page_seo')->whereIn('id', $rows->keys())->update(['og_image' => null]);

        $rows->each(fn (string $path) => PageSeo::forgetCache($path));
    }

    public function down(): void
    {
        // The pictures belong to a design that is gone.
    }
};
