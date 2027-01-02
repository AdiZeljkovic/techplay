<?php

namespace App\Filament\Resources;

use App\Filament\Resources\GameRatingResource\Pages;
use App\Models\GameRating;
use App\Support\Shot;
use App\Support\TechplayScore;
use Filament\Actions\Action;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Filters\TernaryFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\HtmlString;

/**
 * What members gave a game, and what they wrote about it. Here to be read and,
 * when it has to be, taken down.
 */
class GameRatingResource extends Resource
{
    /**
     * Hidden while the table is empty.
     *
     * The screen still exists and still works — this only keeps a row out of a
     * sidebar of forty-two, where a permanent zero is a row the eye learns to
     * skip. It comes back on its own with the first record.
     */
    public static function shouldRegisterNavigation(): bool
    {
        return static::getModel()::query()->exists();
    }

    protected static ?string $model = GameRating::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-hand-thumb-up';

    protected static ?string $navigationLabel = 'Game Ratings';

    public static function getModelLabel(): string
    {
        return 'rating';
    }

    /** Loaded with the list: fifty queries a page drew one column without it. */
    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->with(['user:id,username', 'game:id,name,slug,cover_url']);
    }

    public static function getNavigationGroup(): ?string
    {
        return 'Game Database';
    }

    protected static ?int $navigationSort = 20;

    public static function form(Schema $schema): Schema
    {
        return $schema
            ->columns(1)
            ->components([
                Section::make()
                    ->schema([
                        Forms\Components\Select::make('rating')
                            ->label('Score, out of '.TechplayScore::TOP)
                            ->options(self::scores())
                            ->selectablePlaceholder(false)
                            ->native(false)
                            ->required(),
                        Forms\Components\Textarea::make('review')
                            ->label('Review')
                            ->placeholder('Only a score, nothing written.')
                            ->rows(8)
                            ->autosize()
                            ->maxLength(1000),
                    ]),
            ]);
    }

    /** @return array<int, string> ten first */
    private static function scores(): array
    {
        $scores = range(TechplayScore::TOP, 1);

        return array_combine($scores, array_map('strval', $scores));
    }

    public static function gameName(GameRating $record): string
    {
        return $record->game?->name ?? $record->game_slug;
    }

    /** The review's own page; a score alone has none, and a draft is not out. */
    public static function siteUrl(GameRating $record): ?string
    {
        return filled($record->review) && ! $record->is_draft && $record->user
            ? config('app.site_url').$record->path()
            : null;
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                ImageColumn::make('game.cover_url')
                    ->label('')
                    ->visibleFrom('md')
                    ->state(fn ($record): ?string => Shot::cut($record->game?->cover_url, 256))
                    ->width('7.5rem')
                    ->imageHeight(54)
                    ->imageWidth(96)
                    ->extraImgAttributes(['class' => 'tp-thumb tp-thumb--whole', 'loading' => 'lazy', 'referrerpolicy' => 'no-referrer']),

                // One cell says who rated which game; a phone has no room for more
                // columns, so there it carries the score and the review as well.
                TextColumn::make('game_slug')
                    ->label('Game')
                    ->formatStateUsing(fn (GameRating $record): string => self::gameName($record))
                    ->description(fn (GameRating $record): HtmlString => new HtmlString(implode('<span class="tp-meta-dot">·</span>', array_filter([
                        '<b class="tp-phone">'.((int) $record->rating).' out of '.TechplayScore::TOP.'</b>',
                        e($record->user?->username ?? 'Somebody no longer here'),
                        e((string) $record->created_at?->format('j M Y')),
                        $record->is_draft ? '<span class="tp-mark">Draft</span>' : null,
                    ])).(filled($record->review) ? '<span class="tp-said">'.e(html_entity_decode($record->review, ENT_QUOTES | ENT_HTML5)).'</span>' : '')))
                    ->searchable(query: fn (Builder $query, string $search): Builder => $query->where(fn (Builder $q) => $q
                        ->whereLike('game_slug', '%'.$search.'%')
                        ->orWhereHas('game', fn (Builder $game) => $game->whereLike('name', '%'.$search.'%'))
                        ->orWhereHas('user', fn (Builder $user) => $user->whereLike('username', '%'.$search.'%'))))
                    ->weight(FontWeight::Medium)
                    ->wrap()
                    ->grow(),

                TextColumn::make('rating')
                    ->label('Score')
                    ->visibleFrom('md')
                    ->weight(FontWeight::SemiBold)
                    ->alignment(Alignment::End)
                    ->extraAttributes(['class' => 'tp-figure'])
                    ->sortable(),

                TextColumn::make('review')
                    ->visibleFrom('md')
                    ->label('What they wrote')
                    ->placeholder('Only a score')
                    ->formatStateUsing(fn (string $state): string => html_entity_decode($state, ENT_QUOTES | ENT_HTML5))
                    ->wrap()
                    ->lineClamp(3)
                    ->extraCellAttributes(['class' => 'tp-wide'])
                    ->searchable(),
            ])
            ->defaultSort('created_at', 'desc')
            ->filters([
                SelectFilter::make('rating')
                    ->label('Score')
                    ->options(self::scores()),
                TernaryFilter::make('has_review')
                    ->label('Review')
                    ->placeholder('All')
                    ->trueLabel('With a review')
                    ->falseLabel('Only a score')
                    ->queries(
                        true: fn (Builder $query) => $query->whereNotNull('review'),
                        false: fn (Builder $query) => $query->whereNull('review'),
                    ),
            ])
            ->recordActions([
                Action::make('onSite')
                    ->label('View on site')
                    ->tooltip('Open on techplay.gg')
                    ->icon('heroicon-o-arrow-top-right-on-square')
                    ->color('gray')
                    ->iconButton()
                    ->url(fn (GameRating $record): ?string => self::siteUrl($record), shouldOpenInNewTab: true)
                    ->visible(fn (GameRating $record): bool => self::siteUrl($record) !== null),
                EditAction::make()->tooltip('Open')->iconButton(),
                DeleteAction::make()->tooltip('Delete')->iconButton(),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    DeleteBulkAction::make(),
                ]),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListGameRatings::route('/'),
            'edit' => Pages\EditGameRating::route('/{record}/edit'),
        ];
    }
}
