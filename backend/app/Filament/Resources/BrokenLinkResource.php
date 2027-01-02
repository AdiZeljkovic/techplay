<?php

namespace App\Filament\Resources;

use App\Filament\Components\Desk;
use App\Filament\Components\Words;
use App\Filament\Resources\BrokenLinkResource\Pages;
use App\Jobs\RecheckBrokenLinks;
use App\Models\BrokenLink;
use App\Services\LinkChecker;
use Filament\Actions\Action;
use Filament\Actions\BulkAction;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteBulkAction;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\HtmlString;
use Illuminate\Support\Str;

/**
 * The 62 dead links finally get somewhere to live.
 *
 * `ScanBrokenLinks` has run weekly since January and written to a table that
 * nothing in the panel ever read. The dashboard learned to count the rows in
 * August; a count you cannot act on from where you read it is a count you read
 * again next week, so this is the screen the number points at.
 *
 * It is built around one measured fact: **most of what the scanner records is
 * not a broken link.** Of the 62 on the books, 29 were 403s from x.com, reddit
 * and samsung — sites refusing a bot, not pages that had gone. Another ten were
 * 5xx from our own game pages during a restart, and three of those four answer
 * 200 today. Roughly a dozen entries were real.
 *
 * So the kinds are kept apart, dead links first, and the screen can ask the
 * question again on the spot.
 */
class BrokenLinkResource extends Resource
{
    protected static ?string $model = BrokenLink::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-link-slash';

    protected static ?int $navigationSort = 60;

    protected static ?string $navigationLabel = 'Broken Links';

    protected static ?string $modelLabel = 'broken link';

    public static function getNavigationGroup(): ?string
    {
        return 'System';
    }

    /**
     * The badge is the count of links worth acting on, not the row count.
     *
     * A badge reading 62 when a dozen are real teaches you to ignore the badge.
     */
    public static function getNavigationBadge(): ?string
    {
        $n = static::getModel()::query()->unfixed()->gone()->count();

        return $n > 0 ? (string) $n : null;
    }

    public static function getNavigationBadgeColor(): ?string
    {
        return 'danger';
    }

    public static function getEloquentQuery(): Builder
    {
        // The table shows the article title on every row. Without this it costs
        // one query per row, which on a page of 25 is 25 queries to draw one
        // column — the same mistake the other resources here already carry a
        // comment about.
        return parent::getEloquentQuery()->with(['article:id,title,slug,status,category_id', 'article.category:id,type']);
    }

    public static function form(Schema $schema): Schema
    {
        // Nothing here is editable by hand. A broken link is fixed by editing
        // the article that contains it, one click away in the table.
        return $schema->components([]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('last_checked_at', 'desc')
            ->persistSearchInSession()
            ->searchPlaceholder('Find by address or article')
            ->paginationPageOptions([25, 50, 100])
            ->defaultPaginationPageOption(25)
            ->emptyStateIcon('heroicon-o-check-circle')
            ->emptyStateHeading('Nothing here')
            ->emptyStateDescription('Every link in every published article is checked on Sunday night.')
            ->columns([
                // The address is what has to be read; where it stands and when
                // it was tried are the line under it.
                TextColumn::make('url')
                    ->label('Link')
                    ->formatStateUsing(fn (string $state): HtmlString => Words::link($state, Str::limit($state, 110), out: true))
                    ->description(fn (BrokenLink $record): HtmlString => Words::meta([
                        $record->is_fixed ? null : Words::mark($record->status_code ? (string) $record->status_code : 'No answer'),
                        $record->isInternal() ? 'our own page' : null,
                        $record->article ? 'in '.Words::link(Desk::editUrl($record->article), $record->article->title) : null,
                        $record->last_checked_at ? 'checked '.e($record->last_checked_at->diffForHumans()) : null,
                    ]))
                    ->wrap()
                    ->grow()
                    ->searchable(query: fn (Builder $query, string $search): Builder => $query->where(fn (Builder $either) => $either
                        ->whereLike('url', '%'.$search.'%')
                        ->orWhereHas('article', fn (Builder $article) => $article->whereLike('title', '%'.$search.'%')))),
            ])
            ->recordActions([
                /*
                 * Status codes go stale the moment they are written. Three of
                 * the four 5xx entries examined the day this was built answered
                 * 200 by then — the scan had run during a restart. Without a way
                 * to ask again, the only way to clear a stale row is to trust it
                 * and delete it, which is how a list stops being trusted.
                 */
                Action::make('recheck')
                    ->label('Check again')
                    ->extraAttributes(['class' => 'tp-word'])
                    ->color('gray')
                    ->action(function (BrokenLink $record): void {
                        $result = app(LinkChecker::class)->check($record->url);

                        $record->update([
                            'status_code' => $result['status_code'],
                            'error_message' => $result['error_message'],
                            'last_checked_at' => now(),
                            'is_fixed' => $result['ok'],
                        ]);

                        $result['ok']
                            ? Notification::make()
                                ->title('The link works')
                                ->body('Moved to Fixed.')
                                ->success()
                                ->send()
                            : Notification::make()
                                ->title('Still not working')
                                ->body($result['status_code'] ? 'The site answered '.$result['status_code'].'.' : 'The site did not answer.')
                                ->warning()
                                ->send();
                    }),

                Action::make('fixed')
                    ->label('Mark fixed')
                    ->extraAttributes(['class' => 'tp-word'])
                    ->color('gray')
                    ->visible(fn (BrokenLink $record): bool => ! $record->is_fixed)
                    ->action(fn (BrokenLink $record) => $record->markAsFixed()),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    /*
                     * Queued, because ten seconds of network per link does not
                     * fit in a request. This ran inline with a cap of 25, and
                     * `/admin` is served through nginx's `location /` with
                     * `proxy_read_timeout 60s` — so a selection of seven links
                     * could already outlast the request. The rows the loop had
                     * reached were saved, the rest were not, and the admin saw
                     * a 504 instead of the count.
                     *
                     * The cap stays: it bounds one job's runtime, and the panel
                     * says plainly what it did not take.
                     */
                    BulkAction::make('recheckMany')
                        ->label('Check again')
                        ->icon('heroicon-m-arrow-path')
                        ->color('gray')
                        ->action(function (Collection $records): void {
                            $taking = $records->take(25);
                            $skipped = max(0, $records->count() - 25);

                            RecheckBrokenLinks::dispatch($taking->pluck('id')->all());

                            Notification::make()
                                ->title('Checking '.$taking->count().' links in the background')
                                ->body(trim('The table updates as each answers.'.
                                    ($skipped > 0 ? " {$skipped} left unselected — 25 at a time." : '')))
                                ->success()
                                ->send();
                        })
                        ->deselectRecordsAfterCompletion(),

                    BulkAction::make('markFixed')
                        ->label('Mark fixed')
                        ->icon('heroicon-m-check')
                        ->action(fn (Collection $records) => $records->each->markAsFixed())
                        ->deselectRecordsAfterCompletion(),

                    DeleteBulkAction::make(),
                ]),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListBrokenLinks::route('/'),
        ];
    }

    public static function canCreate(): bool
    {
        // Rows arrive from the weekly scan. Typing one in by hand would record a
        // problem nobody has verified.
        return false;
    }
}
