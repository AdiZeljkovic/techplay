<?php

namespace App\Services;

use App\Http\Resources\V1\ArticleResource;
use App\Http\Resources\V1\ReviewResource;
use App\Models\Article;
use App\Models\Guide;
use App\Observers\ArticleObserver;
use App\Observers\GuideObserver;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;

/**
 * A piece as its page would show it, before it is out and without saving it.
 *
 * What is in the form is put aside under a random key for an hour. The site
 * asks the API for that key and draws the answer with the very component every
 * published article goes through, so what the newsroom looks at is the page and
 * not a likeness of it.
 *
 * Nothing here writes to `articles` or `guides`.
 */
class PiecePreview
{
    public const MINUTES = 60;

    private const GAME = 'game:id,slug,name,cover_url,released,rating,genres,platforms,critic_scores';

    /** @param  array<string, mixed>  $state  the form, as it would be saved */
    public static function put(string $kind, array $state, ?int $piece = null): string
    {
        $key = Str::random(40);

        Cache::put(self::cacheKey($key), [
            'kind' => $kind,
            'piece' => $piece,
            'state' => self::plain($state),
        ], now()->addMinutes(self::MINUTES));

        return $key;
    }

    /** @return array{kind: string, piece: ?int, state: array<string, mixed>}|null */
    public static function get(string $key): ?array
    {
        return Cache::get(self::cacheKey($key));
    }

    /**
     * The answer the page reads, in the shape of its own section's endpoint.
     *
     * @param  array{kind: string, piece: ?int, state: array<string, mixed>}  $kept
     * @return array<string, mixed>
     */
    public static function read(array $kept): array
    {
        $guide = $kept['kind'] === 'guides';
        $model = $guide ? Guide::class : Article::class;

        $piece = ($kept['piece'] ? $model::query()->find($kept['piece']) : null) ?? new $model;
        $piece->fill($kept['state']);
        $piece->title = $piece->title ?: 'No headline yet';
        $piece->slug = $piece->slug ?: 'preview';
        $piece->published_at ??= now();

        // Cleaning, the final score, the game it is about: what a save would do
        // to it, by the code that does it. Nothing in there writes.
        app($guide ? GuideObserver::class : ArticleObserver::class)->saving($piece);

        if ($guide) {
            $piece->load(['author:id,username,display_name,avatar_url,bio', self::GAME]);

            return [
                'kind' => 'guides',
                'piece' => $piece->toArray(),
                'game' => ContentGameLinker::gamePayload($piece->game),
            ];
        }

        $piece->load(['author', 'category', self::GAME]);

        return [
            'kind' => $kept['kind'],
            'piece' => $kept['kind'] === 'reviews' ? new ReviewResource($piece) : new ArticleResource($piece),
        ];
    }

    /**
     * A file that was just picked has no address of its own yet; the one the
     * panel shows it under does for an hour.
     */
    private static function plain(mixed $state): mixed
    {
        if ($state instanceof TemporaryUploadedFile) {
            return rescue(fn (): string => $state->temporaryUrl(), report: false);
        }

        if (! is_array($state)) {
            return $state;
        }

        $state = array_map(self::plain(...), $state);

        // An upload field holds a list keyed by made-up ids; a guide's step keeps one picture.
        if (is_array($state['image'] ?? null)) {
            $state['image'] = array_values($state['image'])[0] ?? null;
        }

        return $state;
    }

    private static function cacheKey(string $key): string
    {
        return "piece-preview:{$key}";
    }
}
