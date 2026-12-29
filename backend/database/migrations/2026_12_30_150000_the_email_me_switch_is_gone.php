<?php

use App\Services\CacheService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * "Email me" in Settings. No notification has gone out by mail since 31 Aug
 * 2026, so all it could still do was stop a giveaway reminder in the bell.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('users', 'email_notifications')) {
            Schema::table('users', fn (Blueprint $table) => $table->dropColumn('email_notifications'));
        }

        $pages = [
            'stop-getting-emails-from-techplay' => [
                'title' => 'Which emails TechPlay sends',
                'excerpt' => 'Two, and both only when you ask: a link that confirms your address and a link that resets your password.',
                'seo_description' => 'TechPlay sends two emails: one that confirms your address and one that resets your password. There is no newsletter to leave.',
                'focus_keyword' => 'techplay emails',
                'content' => <<<'HTML'
<p>There is nothing to switch off. We send two emails, and each one only after somebody asks for it:</p>
<ul>
<li><strong>Confirm your address</strong>, when you register or ask for the link again</li>
<li><strong>Set a new password</strong>, when you use “Forgot your password?”</li>
</ul>
<p>There is no newsletter and no advertising. Everything else, from replies to giveaway reminders, waits under the bell on the site.</p>

<h2>You got one you did not ask for</h2>
<p>Somebody typed your address by mistake. Ignore the message and nothing changes: without the link in it, nobody can use your address or your account.</p>

<h2>Something else claims to be from us</h2>
<p><a href="https://techplay.gg/contact?from=help&amp;article=stop-getting-emails-from-techplay">Tell us</a> and include the full message, headers and all, so we can see who sent it. If you want your account gone, that is <a href="/privacy-and-your-data/delete-your-account-and-what-happens-to-your-data">a different page</a>.</p>
HTML,
            ],
        ];

        foreach ($pages as $slug => $page) {
            DB::table('help_articles')->where('slug', $slug)->update([...$page, 'updated_at' => now()]);
        }

        $changes = [
            'what-we-send-you' => [
                '/reach you in up to three places, and they are controlled separately\./' => 'reach you in two places, and they are controlled separately.',
                '/<h2>In your inbox<\/h2>.*?(?=<h2>)/s' => "<h2>In your inbox</h2>\n<p>Only what your account needs, and only when you ask for it: the link that confirms your address and the link that resets your password. See <a href=\"/email-and-notifications/stop-getting-emails-from-techplay\">which emails TechPlay sends</a>.</p>\n\n",
            ],
            'release-reminders-and-the-calendar' => [
                '/All three appear on the site; whether they reach your inbox .*?<\/a>\./s' => 'All three appear under the bell on the site.',
            ],
            'a-game-appeared-on-my-shelf-by-itself' => [
                '/section=notifications">Settings → Notifications</' => 'section=library">Settings → Library<',
            ],
        ];

        foreach ($changes as $slug => $words) {
            $text = DB::table('help_articles')->where('slug', $slug)->value('content');

            if ($text !== null) {
                DB::table('help_articles')->where('slug', $slug)->update([
                    'content' => preg_replace(array_keys($words), array_values($words), $text),
                    'updated_at' => now(),
                ]);
            }
        }

        foreach ([...array_keys($pages), ...array_keys($changes)] as $slug) {
            Cache::forget(CacheService::articleShowKey('help', $slug));
        }

        CacheService::forgetListings('help');
    }

    public function down(): void
    {
        if (! Schema::hasColumn('users', 'email_notifications')) {
            Schema::table('users', fn (Blueprint $table) => $table->boolean('email_notifications')->default(true));
        }
    }
};
