<?php

use App\Models\PageSeo;
use Illuminate\Database\Migrations\Migration;

/**
 * The Feed (/latest) is gone and answers with a redirect to /news, so its
 * search texts describe a page nobody can open.
 */
return new class extends Migration
{
    public function up(): void
    {
        PageSeo::where('page_path', '/latest')->delete();
        PageSeo::forgetCache('/latest');
    }

    public function down(): void {}
};
