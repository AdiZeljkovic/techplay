<?php

use App\Models\Redirect;
use App\Services\CacheService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The newsletter, its campaigns and the list of who not to write to. On
 * production that is 115 addresses and one campaign (29 Dec 2026).
 *
 * Also the redirects that stood in front of two published articles.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Each table before the one it points at.
        foreach (['mail_campaign_clicks', 'mail_campaign_recipients', 'mail_campaigns', 'mail_suppressions', 'newsletter_subscribers'] as $table) {
            Schema::dropIfExists($table);
        }

        DB::table('mail_templates')->where('key', 'newsletter-verification')->delete();
        Cache::forget('mail-template:newsletter-verification');

        DB::table('redirects')
            ->whereIn('source_url', Redirect::addressesInUse(DB::table('redirects')->pluck('source_url')->all()))
            ->delete();

        $this->help();
    }

    private function help(): void
    {
        DB::table('help_articles')->where('slug', 'the-newsletter')->delete();

        DB::table('help_articles')->where('slug', 'stop-getting-emails-from-techplay')->update([
            'excerpt' => 'One switch in your settings. The mail your account cannot do without still arrives.',
            'seo_description' => 'How to turn off email from TechPlay in your settings, and which account messages still arrive afterwards.',
            'focus_keyword' => 'stop techplay emails',
            'content' => <<<'HTML'
<p>One switch turns off every message your account does not need: <a href="https://techplay.gg/settings?section=notifications">Settings → Notifications</a>, then turn off <strong>Email me</strong>.</p>

<h2>What still arrives, and why</h2>
<p>The switch does not stop mail you need in order to use the account:</p>
<ul>
<li>the address verification link</li>
<li>password resets</li>
</ul>
<p>Without those, somebody who forgot a password would be locked out of their own account. If you want the account gone, that is <a href="/privacy-and-your-data/delete-your-account-and-what-happens-to-your-data">a different page</a>.</p>

<h2>If something else arrives</h2>
<p>We do not send a newsletter or advertising. If a message like that claims to come from TechPlay, <a href="https://techplay.gg/contact?from=help&amp;article=stop-getting-emails-from-techplay">tell us</a> and include the full message, headers and all, so we can see who sent it.</p>
HTML,
            'updated_at' => now(),
        ]);

        $changes = [
            'verification-email-never-arrived' => ['/\s*<h2>One thing this is never<\/h2>.*$/s' => ''],
            'what-we-send-you' => ['/\s*<h2>The newsletter is none of these<\/h2>.*$/s' => ''],
        ];

        foreach ($changes as $slug => $cuts) {
            $text = DB::table('help_articles')->where('slug', $slug)->value('content');

            if ($text !== null) {
                DB::table('help_articles')->where('slug', $slug)->update([
                    'content' => preg_replace(array_keys($cuts), array_values($cuts), $text),
                    'updated_at' => now(),
                ]);
            }
        }

        foreach (['the-newsletter', 'stop-getting-emails-from-techplay', ...array_keys($changes)] as $slug) {
            Cache::forget(CacheService::articleShowKey('help', $slug));
        }

        CacheService::forgetListings('help');
    }

    public function down(): void
    {
        // The addresses are gone; the empty tables are in git.
    }
};
