<?php

namespace App\Filament\Resources;

use App\Filament\Components\Desk;
use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\CommentResource\Pages;
use App\Models\Article;
use App\Models\Comment;
use App\Models\GameRating;
use App\Models\Guide;
use App\Observers\CommentObserver;
use Filament\Actions\Action;
use Filament\Actions\BulkAction;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Collection;
use Illuminate\Support\HtmlString;

class CommentResource extends Resource
{
    protected static ?string $model = Comment::class;

    /**
     * Eager load what the table shows.
     *
     * Filament does not do this by itself — its table code never reads a
     * column's relationship name for loading, only for grouping. Measured on
     * production: without this, ten rows cost one to two extra queries each, so
     * a full page of twenty-five ran about fifty queries to draw one column.
     */
    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->with(['user', 'commentable' => fn (MorphTo $on) => $on->morphWith([Article::class => ['category'], GameRating::class => ['game', 'user']])]);
    }

    public static function getNavigationIcon(): ?string
    {
        return 'heroicon-o-chat-bubble-oval-left-ellipsis';
    }

    public static function getNavigationGroup(): ?string
    {
        return 'Community';
    }

    public static function getNavigationSort(): ?int
    {
        return 40;
    }

    public static function getNavigationBadge(): ?string
    {
        return static::getModel()::where('status', 'pending')->count() ?: null;
    }

    public static function getNavigationBadgeColor(): ?string
    {
        return 'warning';
    }

    /** @return array<string, string> */
    public static function states(): array
    {
        return [
            'approved' => 'On the site',
            'pending' => 'Waiting',
            'spam' => 'Hidden as spam',
        ];
    }

    /** What the comment stands under, by its name. */
    public static function under(Comment $comment): string
    {
        $thing = $comment->commentable;

        return match (true) {
            $thing === null => 'Something no longer here',
            $thing instanceof GameRating => 'A review of '.($thing->game?->name ?? $thing->game_slug),
            default => (string) ($thing->title ?? $thing->name ?? '—'),
        };
    }

    private static function underLink(Comment $comment): HtmlString
    {
        $thing = $comment->commentable;
        $url = $thing instanceof Article || $thing instanceof Guide ? Desk::editUrl($thing) : null;

        return Words::link($url, self::under($comment));
    }

    public static function siteUrl(Comment $comment): ?string
    {
        return $comment->status === 'approved' && $comment->commentable
            ? config('app.site_url').CommentObserver::address($comment)
            : null;
    }

    public static function form(Schema $schema): Schema
    {
        return Split::of($schema, [
            Section::make()
                ->schema([
                    Placeholder::make('answers')
                        ->label('Answers this')
                        ->content(fn (Comment $record): HtmlString => new HtmlString(
                            '<blockquote class="tp-quote">'.nl2br(e(Words::typed($record->parent?->content))).'<small>'
                            .e($record->parent?->user?->username ?? 'Somebody no longer here').'</small></blockquote>',
                        ))
                        ->visible(fn (?Comment $record): bool => $record?->parent !== null),

                    Textarea::make('content')
                        ->label('Comment')
                        ->formatStateUsing(fn (?string $state): string => Words::typed($state))
                        ->required()
                        ->rows(6)
                        ->autosize()
                        ->helperText('These are somebody else\'s words, under their name. Take out what breaks the rules, and add nothing.'),
                ]),
        ], [
            Section::make('Where it stands')
                ->schema([
                    Select::make('status')
                        ->label('State')
                        ->options(self::states())
                        ->selectablePlaceholder(false)
                        ->native(false)
                        ->required(),

                    Placeholder::make('facts')
                        ->hiddenLabel()
                        ->content(fn (Comment $record): HtmlString => Words::facts([
                            'By' => Words::link(
                                $record->user && UserResource::canEdit($record->user) ? UserResource::getUrl('edit', ['record' => $record->user]) : null,
                                $record->user?->username ?? 'Somebody no longer here',
                            ),
                            'Under' => self::underLink($record),
                            'Written' => $record->created_at?->format('j M Y, H:i'),
                            'Answers to it' => ($n = $record->replies()->count()) ? (string) $n : null,
                        ])),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                // The comment is what has to be read; who, when and where are
                // the line under it.
                TextColumn::make('content')
                    ->label('Comment')
                    ->formatStateUsing(fn (string $state): string => Words::typed($state))
                    ->description(fn (Comment $record): HtmlString => Words::meta([
                        $record->status !== 'approved' ? Words::mark(self::states()[$record->status] ?? Words::from($record->status)) : null,
                        '<b class="tp-by">'.e($record->user?->username ?? 'Somebody no longer here').'</b>',
                        e((string) $record->created_at?->diffForHumans()),
                        'under '.self::underLink($record),
                    ]))
                    ->wrap()
                    ->lineClamp(4)
                    ->grow()
                    ->searchable(query: fn (Builder $query, string $search): Builder => $query->where(fn (Builder $either) => $either
                        ->whereLike('content', '%'.$search.'%')
                        ->orWhereHas('user', fn (Builder $user) => $user->whereLike('username', '%'.$search.'%')))),
            ])
            ->searchPlaceholder('Find by words or by who wrote it')
            ->defaultSort('created_at', 'desc')
            ->recordActions([
                Action::make('approve')
                    ->label('Put on the site')
                    ->extraAttributes(['class' => 'tp-word'])
                    ->action(fn (Comment $record) => $record->update(['status' => 'approved']))
                    ->visible(fn (Comment $record): bool => $record->status !== 'approved'),
                Action::make('spam')
                    ->label('Hide as spam')
                    ->extraAttributes(['class' => 'tp-word'])
                    ->action(fn (Comment $record) => $record->update(['status' => 'spam']))
                    ->visible(fn (Comment $record): bool => $record->status !== 'spam'),
                Action::make('onSite')
                    ->label('View on site')
                    ->tooltip('Open on techplay.gg')
                    ->icon('heroicon-o-arrow-top-right-on-square')
                    ->color('gray')
                    ->iconButton()
                    ->url(fn (Comment $record): ?string => self::siteUrl($record), shouldOpenInNewTab: true)
                    ->visible(fn (Comment $record): bool => self::siteUrl($record) !== null),
                EditAction::make(),
                DeleteAction::make()
                    ->modalDescription('The comment goes, and the answers to it with it. Hiding it as spam takes it off the site and keeps it here.'),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    // One by one and through the model: putting a comment on the
                    // site is also when its author earns for it.
                    BulkAction::make('approveAll')
                        ->label('Put on the site')
                        ->icon('heroicon-o-check')
                        ->action(fn (Collection $records) => $records->each->update(['status' => 'approved']))
                        ->deselectRecordsAfterCompletion(),
                    BulkAction::make('spamAll')
                        ->label('Hide as spam')
                        ->icon('heroicon-o-no-symbol')
                        ->action(fn (Collection $records) => $records->each->update(['status' => 'spam']))
                        ->deselectRecordsAfterCompletion(),
                    DeleteBulkAction::make(),
                ]),
            ]);
    }

    public static function getRelations(): array
    {
        return [
            //
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListComments::route('/'),
            // 'create' => Pages\CreateComment::route('/create'),
            'edit' => Pages\EditComment::route('/{record}/edit'),
        ];
    }
}
