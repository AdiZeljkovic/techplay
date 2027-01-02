<?php

use App\Models\Article;
use App\Models\BrokenLink;
use App\Models\Guide;
use Illuminate\Database\Migrations\Migration;

/**
 * Every link in a published text that led to a page that is not there, as
 * measured on the live site on 2 January 2027.
 *
 * Where the right page exists the link goes to it. Where none does, the words
 * stay and the link around them goes. Nothing else in the text is touched.
 */
return new class extends Migration
{
    /*
     * Each save tells the site to fetch the piece again. Inside a transaction
     * it would be handed the old text and keep it, because article pages have
     * no timer.
     */
    public $withinTransaction = false;

    /** slug => [dead address => where it leads now, null for nowhere] */
    private const ARTICLES = [
        // Games whose address changed when the catalogue was rebuilt.
        'bungie-kicks-off-marathon-server-slam-ahead-of-launch' => [
            'https://techplay.gg/games/marathon-2' => 'https://techplay.gg/games/marathon-245427',
        ],
        'alone-in-the-dark-trilogy-is-now-free-to-claim-on-gog' => [
            'https://techplay.gg/games/alone-in-the-dark-2022' => 'https://techplay.gg/games/alone-in-the-dark',
        ],
        'final-fantasy-doesnt-need-more-action-gameplay' => [
            'https://techplay.gg/games/final-fantasy-1987' => 'https://techplay.gg/games/final-fantasy',
            'https://techplay.gg/games/final-fantasy-10' => 'https://techplay.gg/games/final-fantasy-x',
        ],
        // The maker moved the product page.
        'cooler-master-unveils-ch331-gaming-headset-focused-on-core-performance-and-durability' => [
            'https://www.coolermaster.com/catalog/peripheral/audio/ch331/' => 'https://www.coolermaster.com/en-global/products/ch331.html',
        ],
        // The channel's name was one word short; the festival's own site links this one.
        'mate-rimac-robotaxis-may-have-taken-too-much-of-my-focus' => [
            'https://www.youtube.com/@weekendmediafest' => 'https://www.youtube.com/@weekendmediafestival',
        ],
        // The closed beta ended and its address went with it.
        'world-of-tanks-heat-closed-beta-launches-april-16' => ['https://beta.wotheat.com' => null],
        // Pages this site no longer has.
        'privee-world-changing-social-media-by-putting-privacy-first' => ['https://techplay.gg/videos' => null],
        'perplexity-health-launches-ai-medical-assistant-using-wearable-data' => ['https://techplay.gg/forum' => null],
        'world-of-warcraft-midnight-review' => ['https://techplay.gg/wow-analyzer' => null],
        'techplaygg-a-local-idea-a-global-gaming-platform' => ['https://techplay.gg/roadmap' => null],
        // A character's name that the editor took for an address.
        'leon-kennedy-and-lucia-from-gta-6-among-the-top-ten-most-searched-video-game-characters-on-pornhub' => ['http://D.Va' => null],
    ];

    private const GUIDES = [
        'top-world-of-warcraft-midnight-addons-to-use-in-2026' => ['https://techplay.gg/wow-analyzer' => null],
    ];

    /** On the list, and never broken: see LinkChecker and ScanBrokenLinks. */
    private const NOT_BROKEN = [
        'https://www.guildwars2.com/en/news/shadow-of-the-mad-king-2026-is-now-live/',
        'https://www.arena.net/en',
        'https://bsky.app/profile/remedygames.com/post/3mxwgoj4xwf2w',
    ];

    public function up(): void
    {
        foreach ([Article::class => self::ARTICLES, Guide::class => self::GUIDES] as $model => $pieces) {
            foreach ($pieces as $slug => $links) {
                $piece = $model::where('slug', $slug)->first();

                if (! $piece) {
                    continue;
                }

                $text = $this->lead((string) $piece->content, $links);

                if ($text !== $piece->content) {
                    // Quietly, because an ordinary save cleans the whole text and
                    // would straighten old headings and pictures along the way.
                    $piece->forceFill(['content' => $text])->saveQuietly();
                    // And then aloud, so the site fetches the piece again.
                    $piece->touch();
                }

                if ($piece instanceof Article) {
                    BrokenLink::where('article_id', $piece->id)
                        ->whereIn('url', array_keys($links))
                        ->update(['is_fixed' => true]);
                }
            }
        }

        BrokenLink::whereIn('url', self::NOT_BROKEN)
            ->orWhere('url', 'like', 'https://t.co/M57L2BLUoQ&quot;%')
            ->update(['is_fixed' => true]);
    }

    /** @param array<string, ?string> $links */
    private function lead(string $html, array $links): string
    {
        foreach ($links as $dead => $right) {
            $html = preg_replace_callback(
                '~(<a\b[^>]*\bhref=")'.preg_quote($dead, '~').'("[^>]*>)(.*?)</a>~s',
                fn (array $m): string => $right === null ? $m[3] : $m[1].$right.$m[2].$m[3].'</a>',
                $html,
            ) ?? $html;
        }

        return $html;
    }
};
