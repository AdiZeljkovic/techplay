<?php

namespace App\Filament\Pages;

use App\Models\Game;
use App\Models\GameMatchDecision;
use App\Models\GameStoreLink;
use App\Services\Releases\GameMatcher;
use App\Services\Releases\GameMerger;
use App\Services\Releases\TitleNormalizer;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Filament\Support\Enums\Width;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Where an editor settles what the aggregator would not settle alone.
 *
 * The calendar folds a game arriving from several stores into one entry, but
 * only when it is safe to. Anything closer than certain — "Outcasts Reborn"
 * against "Outcast Reborn", two days apart — is left here rather than fused on
 * a hunch, because an unmerged duplicate is visible and embarrassing while a
 * wrong merge is invisible and wrong.
 *
 * A ruling made here is permanent. It is stored against the normalised titles
 * rather than the games, so it survives one of them being merged away, and
 * every later sync obeys it without asking again.
 */
class ReleaseCalendar extends Page
{
    protected string $view = 'filament.pages.release-calendar';

    protected static ?string $title = 'Duplicate Games';

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }

    public static function getNavigationIcon(): ?string
    {
        return 'heroicon-o-document-duplicate';
    }

    public static function getNavigationLabel(): string
    {
        return 'Duplicate Games';
    }

    public static function getNavigationGroup(): ?string
    {
        return 'Game Database';
    }

    /**
     * Under Games: the one thing done here is ruling whether two of them are
     * the same. It was called Release Calendar until 29 Dec 2026, which is
     * where the duplicates show, not what the page is for.
     */
    public static function getNavigationSort(): ?int
    {
        return 15;
    }

    /** Where the badge count lives, so the two places that clear it agree. */
    private const BADGE_KEY = 'release-calendar.pending-count';

    /**
     * The number in the sidebar, which is drawn on every navigation.
     *
     * Uncached, this was the most expensive thing in the panel by a wide
     * margin: `pending()` compares every game carrying a match_key pairwise
     * and asks the decisions table about each candidate pair. The panel is a
     * SPA, so that ran on every click, for every member of staff, to render a
     * number that changes when the weekly pipeline runs or when somebody rules
     * on a pair. Both of those clear the key, so the TTL is only a backstop.
     *
     * The cache does not protect the first computation, and that one runs
     * inside whatever admin page asked for it. When `candidates()` hydrated
     * every entry it outgrew the 128 MB worker at ~8,400 games, and the whole
     * panel answered 500 from 1 Nov 2026 — see `GameMerger::candidates()`.
     */
    public static function getNavigationBadge(): ?string
    {
        $waiting = Cache::remember(
            self::BADGE_KEY,
            now()->addMinutes(15),
            fn () => count(app(static::class)->pending()),
        );

        return $waiting > 0 ? (string) $waiting : null;
    }

    /** A ruling changes the queue, so the badge must not answer from before it. */
    private static function forgetBadge(): void
    {
        Cache::forget(self::BADGE_KEY);
    }

    public static function canAccess(): bool
    {
        $user = auth()->user();

        return $user && (
            $user->hasRole(['Super Admin', 'Editor-in-Chief', 'Editor'])
            || $user->isAdmin()
        );
    }

    /**
     * Pairs the rules would not decide. Nothing here is a fault — it is the
     * queue doing its job.
     *
     * @return array<int,array>
     */
    public function pending(): array
    {
        $merger = app(GameMerger::class);
        $matcher = app(GameMatcher::class);
        $rows = [];

        foreach ($merger->candidates() as [$left, $right]) {
            $verdict = $matcher->verdict($this->describe($left), $this->describe($right));

            if ($verdict !== GameMatcher::REVIEW) {
                continue;
            }

            // The older page is the one a merge keeps, so it is always first.
            $rows[] = $left->id <= $right->id
                ? ['left' => $left, 'right' => $right]
                : ['left' => $right, 'right' => $left];
        }

        return $rows;
    }

    /**
     * What tells two games apart, in the words somebody would use.
     *
     * @return array{says: string, date: bool, publisher: bool}
     */
    public static function compare(Game $left, Game $right): array
    {
        $publisher = fn (Game $game): string => mb_strtolower(trim((string) (($game->publishers ?? [])[0] ?? '')));

        $days = $left->released && $right->released ? (int) abs($left->released->diffInDays($right->released)) : null;
        [$one, $other] = [$publisher($left), $publisher($right)];
        // "Crazysoft" and "Crazysoft Limited" are one house.
        $sameHouse = $one === $other || ($one !== '' && $other !== '' && (str_starts_with($one, $other) || str_starts_with($other, $one)));

        return [
            'says' => match (true) {
                $days === null => 'One has no date',
                $days === 0 => 'Same date',
                default => $days.' '.Str::plural('day', $days).' apart',
            }.', '.($sameHouse ? 'same publisher' : 'different publishers'),
            'date' => $days !== 0,
            'publisher' => ! $sameHouse,
        ];
    }

    /**
     * The line above the queue.
     *
     * @param  array<int, array>  $pending
     * @return array<string, mixed> as `ListPulse::pulse()` returns it
     */
    public function pulse(array $pending): array
    {
        $synced = GameStoreLink::max('last_synced_at');

        return [
            'lead' => [
                'label' => 'waiting for a decision',
                'value' => (string) count($pending),
                'unit' => Str::plural('pair', count($pending)),
            ],
            'figures' => [
                ['label' => 'Games from stores', 'value' => number_format(Game::whereNotNull('match_key')->count())],
                ['label' => 'Stores last read', 'value' => $synced ? Carbon::parse($synced)->diffForHumans() : 'never'],
            ],
        ];
    }

    /** What the aggregator currently holds, per store. */
    public function inventory(): array
    {
        return GameStoreLink::query()
            ->selectRaw('store, count(*) filter (where game_id is not null) as listed, count(*) as seen, max(last_synced_at) as synced')
            ->groupBy('store')
            ->orderBy('store')
            ->get()
            ->map(fn ($row) => [
                'store' => $row->store,
                'listed' => (int) $row->listed,
                'seen' => (int) $row->seen,
                'synced' => $row->synced,
            ])
            ->all();
    }

    /** These are one game. Record it, then fold them together. */
    public function same(int $leftId, int $rightId): void
    {
        [$left, $right] = [Game::find($leftId), Game::find($rightId)];

        if (! $left || ! $right) {
            return;
        }

        $this->remember($left, $right, true);

        // The merger reads the ruling and does the rest, so the fields are
        // combined by the same rules as every other merge.
        app(GameMerger::class)->run();

        Notification::make()
            ->title('Merged')
            ->body("{$left->name} and {$right->name} are one page now.")
            ->success()
            ->send();
    }

    /** These are different games. Record it so nothing asks again. */
    public function different(int $leftId, int $rightId): void
    {
        [$left, $right] = [Game::find($leftId), Game::find($rightId)];

        if (! $left || ! $right) {
            return;
        }

        $this->remember($left, $right, false);

        Notification::make()
            ->title('Kept apart')
            ->body("{$left->name} and {$right->name} will not be merged.")
            ->success()
            ->send();
    }

    private function remember(Game $left, Game $right, bool $same): void
    {
        $normalizer = app(TitleNormalizer::class);
        $matcher = app(GameMatcher::class);

        [$a, $b] = $matcher->orderedPair(
            $normalizer->key($left->name),
            $normalizer->key($right->name),
        );

        GameMatchDecision::updateOrCreate(
            ['left_key' => $a, 'right_key' => $b],
            ['same_game' => $same, 'decided_by' => auth()->id()],
        );

        self::forgetBadge();
    }

    /** @return array{title:string,released:?string,publisher:?string} */
    private function describe(Game $game): array
    {
        return [
            'title' => $game->name,
            'released' => $game->released?->toDateString(),
            'publisher' => ($game->publishers ?? [])[0] ?? null,
        ];
    }

    /** Rulings already made, so a mistake can be found and undone. */
    public function decisions(): array
    {
        return GameMatchDecision::with('decidedBy')
            ->latest()
            ->limit(20)
            ->get()
            ->all();
    }

    public function undo(int $decisionId): void
    {
        GameMatchDecision::whereKey($decisionId)->delete();

        self::forgetBadge();

        Notification::make()
            ->title('Ruling withdrawn')
            ->body('If both games are still here, the pair is back in the list.')
            ->success()
            ->send();
    }
}
