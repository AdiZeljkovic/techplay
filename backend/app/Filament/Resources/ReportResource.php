<?php

namespace App\Filament\Resources;

use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\ReportResource\Pages;
use App\Models\Comment;
use App\Models\GameListComment;
use App\Models\Report;
use Filament\Actions\Action;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Select;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\HtmlString;

class ReportResource extends Resource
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

    protected static ?string $model = Report::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-flag';

    protected static ?int $navigationSort = 50;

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
        return parent::getEloquentQuery()->with([
            'reporter:id,username',
            'reportable' => fn (MorphTo $on) => $on->morphWith([
                Comment::class => ['user', 'commentable'],
                GameListComment::class => ['user', 'list'],
            ]),
        ]);
    }

    public static function getNavigationGroup(): ?string
    {
        return 'Community';
    }

    /** Somebody reported this and nobody has answered; the menu is where it shows. */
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
            'pending' => 'Waiting',
            'resolved' => 'Taken down',
            'dismissed' => 'Nothing wrong',
        ];
    }

    /**
     * The words somebody complained about.
     *
     * The screen named a class and a number, so judging a report meant finding
     * comment 4127 somewhere else first. Two things can be reported: a comment
     * on a page of ours, and a comment on a member's list.
     */
    public static function words(Report $report): ?string
    {
        $thing = $report->reportable;

        return $thing ? Words::typed($thing instanceof GameListComment ? $thing->body : $thing->content) : null;
    }

    private static function writer(Report $report): string
    {
        return $report->reportable?->user?->username ?? 'Somebody no longer here';
    }

    private static function place(Report $report): string
    {
        $thing = $report->reportable;

        return match (true) {
            $thing instanceof GameListComment => 'on the list "'.($thing->list?->name ?? '').'"',
            $thing instanceof Comment => 'under '.CommentResource::under($thing),
            default => '',
        };
    }

    /**
     * Off the site, and every other complaint about the same words answered
     * with it. A comment is hidden and can come back; one on a list has no such
     * state, so there it is deleted.
     */
    public static function takeDown(Report $report): void
    {
        $thing = $report->reportable;

        $thing instanceof Comment ? $thing->update(['status' => 'spam']) : $thing?->delete();

        Report::query()
            ->where('reportable_type', $report->reportable_type)
            ->where('reportable_id', $report->reportable_id)
            ->where('status', 'pending')
            ->update(['status' => 'resolved']);
    }

    /** The two answers there are, in the list and on the report's own page. */
    public static function answers(): array
    {
        return [
            Action::make('takeDown')
                ->label('Take it down')
                ->extraAttributes(['class' => 'tp-word'])
                ->requiresConfirmation()
                ->modalHeading('Take this comment off the site')
                ->modalDescription(fn (Report $record): string => $record->reportable instanceof GameListComment
                    ? 'It is deleted. Comments on lists cannot be hidden and brought back.'
                    : 'It is hidden as spam, and you can put it back from Comments.')
                ->action(fn (Report $record) => self::takeDown($record))
                ->visible(fn (Report $record): bool => $record->status === 'pending' && $record->reportable !== null),
            Action::make('dismiss')
                ->label('Nothing wrong')
                ->extraAttributes(['class' => 'tp-word'])
                ->action(fn (Report $record) => $record->update(['status' => 'dismissed']))
                ->visible(fn (Report $record): bool => $record->status === 'pending'),
        ];
    }

    public static function form(Schema $schema): Schema
    {
        return Split::of($schema, [
            Section::make('What was reported')
                ->schema([
                    Placeholder::make('words')
                        ->hiddenLabel()
                        ->content(fn (Report $record): HtmlString => new HtmlString(
                            '<blockquote class="tp-quote">'.nl2br(e(self::words($record) ?? 'It is no longer here.')).'</blockquote>',
                        )),
                    Placeholder::make('why')
                        ->label('Why')
                        ->content(fn (Report $record): string => Words::typed($record->reason) ?: 'They gave no reason.'),
                ]),
        ], [
            Section::make('Answer')
                ->schema([
                    Select::make('status')
                        ->label('State')
                        ->options(self::states())
                        ->selectablePlaceholder(false)
                        ->native(false)
                        ->required()
                        ->helperText('This only files the report. "Take it down" above is what hides the comment.'),
                    Placeholder::make('facts')
                        ->hiddenLabel()
                        ->content(fn (Report $record): HtmlString => Words::facts([
                            'Written by' => self::writer($record),
                            'Where' => ucfirst(self::place($record)),
                            'Reported by' => $record->reporter?->username ?? 'Somebody no longer here',
                            'When' => $record->created_at?->format('j M Y, H:i'),
                        ])),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->columns([
                TextColumn::make('reportable_id')
                    ->label('What was reported')
                    ->formatStateUsing(fn (Report $record): string => self::words($record) ?? 'It is no longer here')
                    ->description(fn (Report $record): HtmlString => Words::meta([
                        $record->status !== 'pending' ? Words::mark(self::states()[$record->status] ?? Words::from($record->status)) : null,
                        'by <b class="tp-by">'.e(self::writer($record)).'</b>',
                        e(self::place($record)),
                        e('reported by '.($record->reporter?->username ?? 'somebody no longer here').' '.$record->created_at?->diffForHumans()),
                    ]))
                    ->wrap()
                    ->lineClamp(4)
                    ->grow(),

                TextColumn::make('reason')
                    ->label('Why')
                    ->formatStateUsing(fn (string $state): string => Words::typed($state))
                    ->placeholder('No reason given')
                    ->searchable()
                    ->visibleFrom('md')
                    ->wrap()
                    ->extraCellAttributes(['class' => 'tp-wide']),
            ])
            ->recordActions([...self::answers(), EditAction::make()->label('Open')])
            ->toolbarActions([
                BulkActionGroup::make([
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
            'index' => Pages\ListReports::route('/'),
            // 'create' => Pages\CreateReport::route('/create'),
            'edit' => Pages\EditReport::route('/{record}/edit'),
        ];
    }
}
