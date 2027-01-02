<?php

namespace App\Filament\Resources;

use App\Filament\Components\GameFields;
use App\Filament\Resources\GameResource\Pages;
use App\Filament\Resources\GameResource\Pages\ListGames;
use App\Models\Game;
use App\Support\Shot;
use Filament\Actions\Action;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Enums\PaginationMode;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\HtmlString;

class GameResource extends Resource
{
    /**
     * Findable from the top bar.
     *
     * The search box was wired to four resources, none of them the ones
     * anybody looks for. A hit is titled by `$recordTitleAttribute` and
     * matched against the columns below.
     */
    protected static ?string $recordTitleAttribute = 'name';

    /**
     * Five hits, not fifty.
     *
     * Filament's default is 50 per resource, and with 332,455 games in the
     * catalogue any common word floods the panel: searching "adi" returned
     * fifty games and buried the two users it was actually looking for. The
     * point of a global search is to show a spread across types and let you
     * pick a lane — for more of one kind, that resource's own list is one
     * click away and has filters.
     */
    protected static int $globalSearchResultsLimit = 5;

    /** @return list<string> */
    public static function getGloballySearchableAttributes(): array
    {
        return ['name'];
    }

    /** @return array<string, string|null> */
    public static function getGlobalSearchResultDetails(Model $record): array
    {
        return array_filter(['Released' => static::released($record)]);
    }

    protected static ?string $model = Game::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-puzzle-piece';

    protected static ?string $slug = 'games-database';

    protected static ?int $navigationSort = 10;

    public static function getNavigationGroup(): ?string
    {
        return 'Game Database';
    }

    public static function getNavigationLabel(): string
    {
        return 'Games';
    }

    public static function getModelLabel(): string
    {
        return 'game';
    }

    public static function form(Schema $schema): Schema
    {
        return $schema
            ->columns(['default' => 1, 'lg' => 3])
            ->components(GameFields::make());
    }

    public static function siteUrl(Game $game): string
    {
        return config('app.site_url').'/games/'.$game->slug;
    }

    /** Whether Google is offered the page, and if not, what stands in the way. */
    public static function google(Game $game): string
    {
        $is = fn (string $scope): bool => Game::query()->{$scope}()->whereKey($game->getKey())->exists();

        return match (true) {
            filled($game->copy_of) => 'Not offered to Google: it repeats another game',
            ! $is('indexable') => 'Not offered to Google: the description is too short',
            ! $is('googleCandidates') => 'Not offered to Google yet: few people look for it',
            default => 'Offered to Google',
        };
    }

    /**
     * The platforms worth filtering by.
     *
     * Not read from the column: `platforms` is a `text[]` across 332,455 rows
     * and `select distinct unnest(...)` on it is a full scan for a dropdown.
     * These are the ones a person actually looks for, spelled the way the
     * catalogue spells them.
     *
     * @var list<string>
     */
    public const PLATFORMS = [
        'PC',
        'PlayStation 5',
        'PlayStation 4',
        'Xbox Series X|S',
        'Xbox One',
        'Nintendo Switch',
        'Nintendo Switch 2',
        'iOS',
        'Android',
        'macOS',
        'Linux',
    ];

    /** No pictures, in every way the importers wrote it. */
    public const NO_PICTURES = "(screenshots IS NULL OR CAST(screenshots AS TEXT) IN ('[]', '{}', 'null', '', '{\"screenshots\":[]}'))";

    /**
     * The list reads ten columns; the table has forty and weighs 377 MB.
     *
     * `select *` on this catalogue pulled about 2.2 KB of payload per row that
     * nothing on screen used — screenshots (491 B average), box art (399),
     * description (386), attributes (319), videos (238) — and every one of
     * those is TOASTed, so fetching them costs a second lookup each. Measured
     * before this: 165 ms to read twenty-five rows. What is only asked a yes/no
     * question is answered in SQL and never leaves the database.
     *
     * For the list alone. It was `getEloquentQuery()` from May 2026 until
     * 2 Jan 2027, which the edit page loads its record through as well: the
     * form opened with no description, no studios and no pictures, and saving
     * it would have written that emptiness over the game.
     */
    private static function light(Builder $query): Builder
    {
        return $query->select([
            'id',
            'name',
            'slug',
            'cover_url',
            'rating',
            'released',
            'release_precision',
            'platforms',
            'genres',
            'developers',
            // No empty-string descriptions exist (checked: 0 of 332,455), so IS
            // NOT NULL is enough and never has to detoast the column.
            DB::raw('(description IS NOT NULL) AS has_description'),
            DB::raw('(NOT '.self::NO_PICTURES.') AS has_screenshots'),
            DB::raw("EXISTS (SELECT 1 FROM articles WHERE articles.game_id = games.id AND articles.status = 'published') AS is_covered"),
        ]);
    }

    /**
     * By name alone, and the game people know first.
     *
     * The slug was searched as well, which no index answers, and the newest row
     * came first: "witcher" opened on a voice-over pack.
     */
    private static function byName(Builder $query, string $search): Builder
    {
        return $query->whereLike('name', '%'.addcslashes(trim($search), '%_\\').'%');
    }

    private static function knownFirst(Builder $query, string $search): Builder
    {
        return $query
            ->orderByRaw('CASE WHEN lower(name) = ? THEN 0 ELSE 1 END', [mb_strtolower(trim($search))])
            ->orderByRaw('popularity DESC NULLS LAST')
            ->orderByDesc('id');
    }

    protected static function applyGlobalSearchAttributeConstraints(Builder $query, string $search): void
    {
        static::knownFirst(static::byName($query, $search), $search);
    }

    public static function getGlobalSearchEloquentQuery(): Builder
    {
        return parent::getGlobalSearchEloquentQuery()->select(['id', 'name', 'slug', 'released', 'release_precision']);
    }

    /** As much of the date as is known, which is how the site says it too. */
    public static function released(Model $record): ?string
    {
        $day = $record->released;

        return $day === null ? null : match ($record->release_precision) {
            'year' => $day->format('Y'),
            'quarter' => 'Q'.$day->quarter.' '.$day->format('Y'),
            'month' => $day->format('M Y'),
            default => $day->format('j M Y'),
        };
    }

    /** Who made it, and then only what is out of the ordinary. */
    private static function underName(Model $record): HtmlString
    {
        $parts = array_map(e(...), array_filter([
            ($record->developers ?? [])[0] ?? null,
            implode(', ', array_slice($record->genres ?? [], 0, 2)),
        ]));

        if ($record->is_covered) {
            $parts[] = '<span class="tp-mark">We wrote about it</span>';
        }

        $missing = array_keys(array_filter([
            'cover' => blank($record->cover_url),
            'description' => ! $record->has_description,
            'pictures' => ! $record->has_screenshots,
        ]));

        if ($missing) {
            $parts[] = '<span class="tp-lacks">No '.implode(', ', $missing).'</span>';
        }

        return new HtmlString(implode('<span class="tp-meta-dot">·</span>', $parts));
    }

    public static function table(Table $table): Table
    {
        return $table
            /*
             * Simple pagination: previous and next, no page numbers.
             *
             * The numbered pager has to ask `select count(*) from games` on
             * every load, and on 332,455 rows Postgres answers that with a
             * sequential scan — 83 ms measured, on a screen whose own render is
             * 130. Nobody pages to 5,684 anyway; the catalogue is reached by
             * searching and filtering.
             */
            ->paginationMode(PaginationMode::Simple)
            /*
             * Selection stops at the page you are looking at.
             *
             * Filament's "select all" needs a total, and asking `count(*)` of
             * 332,455 rows costs 52 ms on every single load of this screen —
             * a quarter of its render time, spent so a checkbox can offer to
             * select a hundred and forty-two thousand games at once. That is
             * not an operation anyone should reach for from a list, and the
             * bulk action underneath it is Delete.
             */
            ->selectCurrentPageOnly()
            ->modifyQueryUsing(fn (Builder $query) => static::light($query))
            ->searchPlaceholder('Find a game by name')
            ->columns([
                // Covers come tall from IGDB and wide from the stores. Each is
                // shown whole in one box, so neither loses its top or its sides.
                ImageColumn::make('cover_url')
                    ->label('')
                    ->state(fn ($record): ?string => Shot::cut($record->cover_url, 256))
                    ->width('7.5rem')
                    ->imageHeight(54)
                    ->imageWidth(96)
                    ->defaultImageUrl(null)
                    ->extraImgAttributes(['class' => 'tp-thumb tp-thumb--whole', 'loading' => 'lazy', 'referrerpolicy' => 'no-referrer']),

                TextColumn::make('name')
                    ->label('Game')
                    ->searchable(query: fn (Builder $query, string $search): Builder => static::byName($query, $search))
                    ->sortable()
                    ->weight(FontWeight::Medium)
                    ->wrap()
                    ->lineClamp(2)
                    ->grow()
                    ->description(fn (Model $record): HtmlString => static::underName($record)),

                TextColumn::make('platforms')
                    ->visibleFrom('2xl')
                    ->badge()
                    ->color('gray')
                    ->separator(',')
                    ->limitList(3)
                    ->toggleable(),

                TextColumn::make('rating')
                    ->visibleFrom('md')
                    ->label('Rating')
                    ->tooltip('What players gave it elsewhere, out of 10.')
                    ->sortable(query: fn (Builder $query, string $direction): Builder => $query
                        ->orderByRaw('rating '.($direction === 'asc' ? 'ASC' : 'DESC').' NULLS LAST'))
                    ->alignment(Alignment::End)
                    ->placeholder('—')
                    ->formatStateUsing(fn ($state): string => number_format((float) $state, 1))
                    ->extraAttributes(['class' => 'tp-figure']),

                TextColumn::make('released')
                    ->visibleFrom('md')
                    ->label('Released')
                    ->sortable(query: fn (Builder $query, string $direction): Builder => $query
                        ->orderByRaw('released '.($direction === 'asc' ? 'ASC' : 'DESC').' NULLS LAST'))
                    ->alignment(Alignment::End)
                    ->placeholder('No date')
                    ->formatStateUsing(fn (Model $record): ?string => static::released($record))
                    ->extraAttributes(['class' => 'tp-figure']),
            ])
            /*
             * Newest first, not highest rated.
             *
             * `id` descending is the order games arrived in, uses the primary
             * key, and reads twenty-five rows. Rating put the 114,301 unrated
             * ones first and read 38,076 buffers to do it. A search and the
             * other tabs each have an order of their own.
             */
            ->defaultSort(fn (Builder $query, ListGames $livewire): Builder => match (true) {
                filled($livewire->getTableSearch()) => static::knownFirst($query, $livewire->getTableSearch()),
                $livewire->activeTab === 'soon' => $query->orderBy('released')->orderBy('id'),
                $livewire->activeTab === 'known' => $query->orderByRaw('popularity DESC NULLS LAST')->orderByDesc('id'),
                default => $query->orderByDesc('id'),
            })
            ->filters([
                SelectFilter::make('platform')
                    ->label('Platform')
                    ->options(fn () => array_combine(static::PLATFORMS, static::PLATFORMS))
                    ->query(fn (Builder $query, array $data) => filled($data['value'] ?? null)
                        // `@> ARRAY[?]::text[]` is the containment operator the
                        // GIN index answers; `LIKE` on the array's text form
                        // would scan all 332,455 rows.
                        ? $query->whereRaw('platforms @> ARRAY[?]::text[]', [$data['value']])
                        : $query),

                SelectFilter::make('missing')
                    ->label('Missing')
                    ->options([
                        'cover' => 'Cover',
                        'description' => 'Description',
                        'pictures' => 'Pictures',
                        'date' => 'Release date',
                    ])
                    ->query(fn (Builder $query, array $data) => match ($data['value'] ?? null) {
                        'cover' => $query->whereNull('cover_url'),
                        'description' => $query->whereNull('description'),
                        'pictures' => $query->whereRaw(self::NO_PICTURES),
                        'date' => $query->whereNull('released'),
                        default => $query,
                    }),
            ])
            ->recordActions([
                Action::make('onSite')
                    ->label('View on site')
                    ->tooltip('Open on techplay.gg')
                    ->icon('heroicon-o-arrow-top-right-on-square')
                    ->color('gray')
                    ->iconButton()
                    ->url(fn (Model $record): string => static::siteUrl($record), shouldOpenInNewTab: true)
                    ->visible(fn (Model $record): bool => filled($record->slug)),
                EditAction::make()->tooltip('Edit')->iconButton(),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    DeleteBulkAction::make()
                        ->modalDescription('Their pages disappear from the site, and the games from every shelf and list they are on. This cannot be undone.'),
                ]),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => ListGames::route('/'),
            'create' => Pages\CreateGame::route('/create'),
            'edit' => Pages\EditGame::route('/{record}/edit'),
        ];
    }
}
