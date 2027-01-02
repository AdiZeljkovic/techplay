<?php

namespace App\Console\Commands;

use App\Models\Article;
use App\Models\BrokenLink;
use App\Services\LinkChecker;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

class ScanBrokenLinks extends Command
{
    /** When every link was last asked about: a clean scan leaves no row behind to tell. */
    public const SCANNED_AT = 'links:scanned-at';

    protected $signature = 'seo:scan-links {--limit=100 : Max articles to scan}';

    protected $description = 'Scan articles for broken links';

    public function handle()
    {
        $this->info('🔍 Scanning articles for broken links...');

        $limit = (int) $this->option('limit');
        $articles = Article::where('status', 'published')
            ->orderBy('updated_at', 'desc')
            ->limit($limit)
            ->get(['id', 'content']);

        $linksOf = $articles->mapWithKeys(fn (Article $article): array => [$article->id => $this->extractLinks((string) $article->content)]);

        // An address used in ten articles is asked for once.
        $answers = app(LinkChecker::class)->checkMany($linksOf->flatten()->all());

        $totalLinks = 0;
        $brokenCount = 0;

        foreach ($articles as $article) {
            $links = $linksOf[$article->id];
            $broken = [];
            $totalLinks += count($links);

            foreach ($links as $url) {
                $result = $answers[$url];

                if (! $result['ok']) {
                    $brokenCount++;
                    $this->recordBrokenLink($article->id, $url, $result);
                    $broken[] = substr($url, 0, 500);
                }
            }

            // Repaired, or taken out of the article, since the last scan.
            BrokenLink::where('article_id', $article->id)
                ->where('is_fixed', false)
                ->whereNotIn('url', $broken)
                ->update(['is_fixed' => true, 'last_checked_at' => now()]);
        }

        Cache::forever(self::SCANNED_AT, now()->toIso8601String());

        $this->newLine();
        $this->info('📊 Scan complete!');
        $this->table(
            ['Metric', 'Value'],
            [
                ['Articles scanned', $articles->count()],
                ['Total links checked', $totalLinks],
                ['Broken links found', $brokenCount],
            ]
        );

        return 0;
    }

    /**
     * Extract all links from content
     */
    private function extractLinks(string $content): array
    {
        preg_match_all('/href=["\']([^"\']+)["\']/', $content, $matches);

        $links = [];
        foreach ($matches[1] ?? [] as $url) {
            // Written into HTML an address carries `&amp;`; a browser asks for `&`.
            $url = html_entity_decode($url, ENT_QUOTES | ENT_HTML5);

            // The code of an embedded post, pasted as text, where the editor made
            // a link out of half of it. The site draws the post itself.
            if (preg_match('/[\s"<>]/', $url)) {
                continue;
            }

            // Skip internal relative links, anchors, mailto, tel
            if (
                str_starts_with($url, '#') ||
                str_starts_with($url, '/') ||
                str_starts_with($url, 'mailto:') ||
                str_starts_with($url, 'tel:') ||
                str_starts_with($url, 'javascript:')
            ) {
                continue;
            }

            // Only check external HTTP(S) links
            if (str_starts_with($url, 'http://') || str_starts_with($url, 'https://')) {
                $links[] = $url;
            }
        }

        return array_unique($links);
    }

    /**
     * Record a broken link in the database
     */
    private function recordBrokenLink(int $articleId, string $url, array $result): void
    {
        BrokenLink::updateOrCreate(
            [
                'article_id' => $articleId,
                'url' => substr($url, 0, 500),
            ],
            [
                'status_code' => $result['status_code'],
                'error_message' => $result['error_message'],
                'last_checked_at' => now(),
                'is_fixed' => false,
            ]
        );
    }
}
