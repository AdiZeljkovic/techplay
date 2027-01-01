<?php

namespace App\Services;

use App\Filament\Components\Desk;
use App\Models\Article;
use App\Models\Game;
use App\Models\Guide;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * Pages of ours that a piece could lead to, and putting the link in its text.
 *
 * Of the 172 pieces published in the last three months of 2026, 23 linked to
 * another page on the site. Finding one meant leaving the editor, searching the
 * site and copying an address, so nobody did.
 */
class OwnLinks
{
    private const LIMIT = 5;

    /**
     * The game's page first, then what we wrote about the same game, then what
     * carries the same phrase in its headline. Nothing the text links already.
     *
     * @return array<string, array{title: string, kind: string, url: string, mention: string|null}>
     */
    public static function for(string $headline, string $phrase, string $content, ?int $gameId, ?Model $self = null): array
    {
        $gameId ??= $headline === '' ? null : app(ContentGameLinker::class)->match(null, $headline, now()->year);
        $game = $gameId ? Game::query()->select(['id', 'name', 'slug'])->find($gameId) : null;
        $found = [];

        if ($game) {
            $found += static::entry($game);
        }

        foreach (static::pieces($phrase, $game?->id, $self) as $piece) {
            $found += static::entry($piece);
        }

        $open = array_filter($found, fn (array $page): bool => ! static::linked($content, $page['url']));

        return array_slice($open, 0, self::LIMIT, true);
    }

    /**
     * What the newsroom looks up by hand: our pieces by headline, then games by
     * name, the best known first.
     *
     * @return array<string, array{title: string, kind: string, url: string, mention: string|null}>
     */
    public static function search(string $words, ?Model $self = null): array
    {
        $words = trim($words);

        if (mb_strlen($words) < 2) {
            return [];
        }

        $found = [];

        foreach (static::pieces($words, null, $self, minimum: 2) as $piece) {
            $found += static::entry($piece);
        }

        // ILIKE on the bare column: that is the form the trigram index answers.
        $games = Game::query()->select(['id', 'name', 'slug'])
            ->whereLike('name', addcslashes($words, '\\%_').'%')
            ->orderByRaw('case when lower(name) = ? then 0 else 1 end', [mb_strtolower($words)])
            ->orderByRaw('length(name)')
            ->limit(self::LIMIT * 2)
            ->get();

        foreach ($games as $game) {
            // Somebody who typed a whole name is after that game's page.
            $found = mb_strtolower($game->name) === mb_strtolower($words)
                ? static::entry($game) + $found
                : $found + static::entry($game);
        }

        return $found;
    }

    /**
     * One page by the key `for()` and `search()` give it.
     *
     * @return array{title: string, kind: string, url: string, mention: string|null}|null
     */
    public static function page(?string $key): ?array
    {
        [$kind, $id] = array_pad(explode('-', (string) $key, 2), 2, null);

        $found = match ($kind) {
            'game' => Game::query()->select(['id', 'name', 'slug'])->find((int) $id),
            'article' => Article::query()->with('category:id,type')->find((int) $id),
            'guide' => Guide::query()->find((int) $id),
            default => null,
        };

        return $found ? (static::entry($found)[$key] ?? null) : null;
    }

    /** @return array<string, array{title: string, kind: string, url: string, mention: string|null}> */
    private static function entry(Model $page): array
    {
        if ($page instanceof Game) {
            return ['game-'.$page->id => ['title' => $page->name, 'kind' => 'Game page', 'url' => static::site().'/games/'.$page->slug, 'mention' => $page->name]];
        }

        $url = Desk::siteUrl($page);

        return $url === null ? [] : [($page instanceof Guide ? 'guide-' : 'article-').$page->getKey() => ['title' => $page->title, 'kind' => Desk::of($page)['name'], 'url' => $url, 'mention' => null]];
    }

    /** @return Collection<int, Model> */
    private static function pieces(string $phrase, ?int $gameId, ?Model $self, int $minimum = 3): Collection
    {
        $phrase = trim($phrase);

        if ($gameId === null && mb_strlen($phrase) < $minimum) {
            return collect();
        }

        $about = fn (Builder $query): Builder => $query
            ->where('status', 'published')
            ->where(function (Builder $query) use ($phrase, $gameId, $minimum): void {
                $query->when($gameId, fn (Builder $query) => $query->where('game_id', $gameId));
                $query->when(mb_strlen($phrase) >= $minimum, fn (Builder $query) => $query
                    ->orWhereRaw("lower(title) like ? escape '\\'", ['%'.mb_strtolower(addcslashes($phrase, '\\%_')).'%']));
            })
            ->latest('published_at')
            ->limit(self::LIMIT);

        $articles = $about(Article::query()->select(['id', 'title', 'slug', 'status', 'category_id', 'game_id', 'published_at'])->with('category:id,type'))
            ->when($self instanceof Article, fn (Builder $query) => $query->whereKeyNot($self->getKey()))
            ->get();

        $guides = $about(Guide::query()->select(['id', 'title', 'slug', 'status', 'game_id', 'published_at']))
            ->when($self instanceof Guide, fn (Builder $query) => $query->whereKeyNot($self->getKey()))
            ->get();

        return $articles->toBase()->concat($guides)
            ->sortByDesc(fn (Model $piece): array => [$gameId !== null && $piece->game_id === $gameId, $piece->published_at]);
    }

    /**
     * The link, in the text: on the first mention of the name when there is
     * one, otherwise as a line of its own at the end.
     */
    public static function place(string $html, string $title, string $url, ?string $mention = null): string
    {
        $parts = preg_split('/(<[^>]+>)/', $html, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [];
        $closed = 0;

        if (filled($mention)) {
            $name = preg_replace("/['’]/u", "(?:['’]|&#0?39;)", preg_quote(htmlspecialchars($mention, ENT_NOQUOTES), '/'));

            foreach ($parts as $i => $part) {
                // Never inside another link, and a heading is not the place for one.
                if (preg_match('/^<(\/?)(?:a|h[1-6]|pre|code|figcaption)\b/i', $part, $tag)) {
                    $closed += $tag[1] === '' ? 1 : -1;
                } elseif ($closed === 0 && ! str_starts_with($part, '<')) {
                    // "The Witcher" in "The Witcher 4" is another game.
                    $new = preg_replace_callback('/(?<![\p{L}\p{N}])'.$name.'(?![\p{L}\p{N}]|\s\d)/iu', fn (array $m): string => '<a href="'.e($url).'">'.$m[0].'</a>', $part, 1, $done);

                    if ($done) {
                        $parts[$i] = $new;

                        return implode('', $parts);
                    }
                }
            }
        }

        return $html.'<p>Read more: <a href="'.e($url).'">'.e($title).'</a></p>';
    }

    private static function linked(string $html, string $url): bool
    {
        return (bool) preg_match('~href="[^"]*'.preg_quote((string) parse_url($url, PHP_URL_PATH), '~').'(?=["/?#])~i', $html);
    }

    private static function site(): string
    {
        return rtrim((string) config('app.site_url'), '/');
    }
}
