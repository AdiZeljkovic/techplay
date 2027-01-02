<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

/**
 * Asks a URL whether it is still there, and tries not to be lied to.
 *
 * The scanner this replaces sent a `HEAD` request identifying itself as
 * "TechPlay Link Checker/1.0", and on 16 Aug 2026 that produced 29 of the 62
 * links on record — x.com eight times, twitter.com eight, reddit three,
 * samsung four — all with status 403. None of those links is broken. They are
 * sites that refuse `HEAD`, refuse an obvious bot, or both.
 *
 * A checker whose false positives outnumber its true ones is worse than no
 * checker: somebody opens the list, finds the first three entries are fine,
 * and never opens it again. So this one does two things differently.
 *
 * **It falls back to GET.** `HEAD` is cheaper and many servers implement it
 * badly — 403, 405 and 501 are all common answers to a `HEAD` for a page that
 * serves perfectly well. Whatever the first answer was, a link is only broken
 * once it has been asked for properly. Until 2 Jan 2027 a 404 was believed at
 * once, and guildwars2.com, arena.net and bsky.app all say that to a `HEAD`:
 * three of the eleven links on the list were fine.
 *
 * **It looks like a browser.** Not to sneak past anything: the link is public
 * and a reader following it from an article sends exactly these headers. A
 * checker that gets a different answer than a reader is measuring the wrong
 * thing.
 */
class LinkChecker
{
    /**
     * Chrome on Windows. Boring on purpose — an unusual string is as
     * conspicuous as an honest one and gets the same 403.
     */
    private const AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
        .'(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

    /** How many pages are asked for at the same time. */
    private const AT_ONCE = 8;

    /**
     * @return array{ok: bool, status_code: int, error_message: ?string}
     */
    public function check(string $url): array
    {
        return $this->checkMany([$url])[$url];
    }

    /**
     * Eight at a time. One after another, every link in 875 articles took over
     * an hour, most of it spent waiting for sites that never answer.
     *
     * @param  array<int, string>  $urls
     * @return array<string, array{ok: bool, status_code: int, error_message: ?string}>
     */
    public function checkMany(array $urls): array
    {
        $results = [];

        foreach (array_chunk(array_values(array_unique($urls)), self::AT_ONCE) as $some) {
            $answers = $this->ask($some, 'head');
            $failed = array_keys(array_filter($answers, fn (array $answer): bool => ! $answer['ok']));

            // The GET answer replaces the HEAD one whichever way it goes. It is
            // what a reader following the link would see, and that is the only
            // question worth recording.
            $results += ($failed ? $this->ask($failed, 'get') : []) + $answers;
        }

        return $results;
    }

    /**
     * @param  array<int, string>  $urls
     * @return array<string, array{ok: bool, status_code: int, error_message: ?string}>
     */
    private function ask(array $urls, string $method): array
    {
        $answers = Http::pool(fn (Pool $pool) => array_map(
            fn (string $url) => $this->asReader($pool->as($url))->{$method}($url),
            $urls,
        ));

        return array_combine($urls, array_map(fn (string $url): array => $this->read($answers[$url] ?? null), $urls));
    }

    private function asReader(PendingRequest $request): PendingRequest
    {
        return $request->timeout(10)
            ->withHeaders([
                'User-Agent' => self::AGENT,
                'Accept' => 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language' => 'en-US,en;q=0.9',
            ])
            ->withOptions([
                // A link that redirects is not broken. Without this, every
                // shortened URL and every http→https upgrade counted as a
                // 301 and therefore as a failure.
                'allow_redirects' => ['max' => 5, 'strict' => false],
            ]);
    }

    /**
     * @return array{ok: bool, status_code: int, error_message: ?string}
     */
    private function read(mixed $answer): array
    {
        if ($answer instanceof Response) {
            return [
                'ok' => $answer->status() >= 200 && $answer->status() < 400,
                'status_code' => $answer->status(),
                'error_message' => null,
            ];
        }

        return [
            'ok' => false,
            'status_code' => 0,
            'error_message' => $answer instanceof \Throwable ? substr($answer->getMessage(), 0, 255) : 'No answer',
        ];
    }
}
