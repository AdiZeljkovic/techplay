<?php

namespace App\Filament\Resources;

use App\Exceptions\AlreadyDrawn;
use App\Filament\Components\CopyAddress;
use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\GiveawayResource\Pages;
use App\Models\Giveaway;
use App\Support\Shot;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\RichEditor;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\HtmlString;
use Illuminate\Support\Str;

class GiveawayResource extends Resource
{
    /**
     * Findable from the top bar.
     *
     * The search box was wired to four resources, none of them the ones
     * anybody looks for. A hit is titled by `$recordTitleAttribute` and
     * matched against the columns below.
     */
    protected static ?string $recordTitleAttribute = 'title';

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
        return ['title', 'slug'];
    }

    /** @return array<string, string|null> */
    public static function getGlobalSearchResultDetails(Model $record): array
    {
        return array_filter(['Status' => self::STATES[$record->status] ?? $record->status]);
    }

    protected static ?string $model = Giveaway::class;

    protected static ?int $navigationSort = 10;

    public static function getNavigationGroup(): ?string
    {
        return 'Shop & Monetization';
    }

    public static function getNavigationIcon(): string
    {
        return 'heroicon-o-gift';
    }

    /**
     * Draws that are over and were never made.
     *
     * The first version of this asked for `winner_id IS NULL AND ends_at <
     * NOW() AND status != 'ended'`, and the last clause excluded exactly the
     * case it was built to catch: a giveaway an editor had closed without
     * drawing. The World of Tanks draw sat like that for 207 days with 18
     * people waiting, and this badge was empty the whole time.
     *
     * `winner_announced_at` rather than `winner_id`, because a tiered draw
     * writes winners into the tiers and leaves `winner_id` null — so the old
     * column would have made every properly finished multi-prize giveaway
     * badge forever.
     *
     * And `whereHas('entries')`, because a giveaway nobody entered has nothing
     * to draw. Without it the badge would name a giveaway that can never be
     * resolved, and a warning that cannot be cleared is one people learn to
     * ignore — which is how the first one was missed. A cancelled one is left
     * out for the same reason.
     */
    public static function getNavigationBadge(): ?string
    {
        $awaiting = self::unfinishedDraws()->count();

        return $awaiting > 0 ? (string) $awaiting : null;
    }

    /** Shared with `giveaways:unfinished`, so the badge and the alarm agree. */
    public static function unfinishedDraws(): Builder
    {
        return Giveaway::query()
            ->whereNull('winner_announced_at')
            ->where('status', '!=', 'cancelled')
            ->where('ends_at', '<', now())
            ->whereHas('entries');
    }

    public static function getNavigationBadgeColor(): ?string
    {
        return 'warning';
    }

    public static function getNavigationLabel(): string
    {
        return 'Giveaways';
    }

    private const STATES = [
        'draft' => 'Not shown yet',
        'active' => 'Running',
        'ended' => 'Ended',
        'cancelled' => 'Cancelled',
    ];

    private const TASKS = [
        'facebook_like' => 'Like our Facebook page',
        'facebook_share' => 'Share on Facebook',
        'instagram_follow' => 'Follow on Instagram',
        'youtube_subscribe' => 'Subscribe on YouTube',
        'twitter_follow' => 'Follow on X',
        'twitter_retweet' => 'Repost on X',
        'discord_join' => 'Join our Discord',
        'visit_url' => 'Visit a page',
        'share_giveaway' => 'Share the giveaway',
        'daily_visit' => 'Come back every day',
        'referral' => 'Bring a friend',
        'custom' => 'Something else',
    ];

    /**
     * One page, in the order it is thought about: what is given away, what is
     * asked for it, and on the right when it runs and who may enter.
     *
     * It was five tabs, and a required date on the fourth stopped a save on
     * the first without showing why.
     */
    public static function form(Schema $schema): Schema
    {
        return Split::of($schema, [
            Section::make()
                ->extraAttributes(['class' => 'tp-story'])
                ->schema([
                    TextInput::make('title')
                        ->required()
                        ->maxLength(100)
                        ->extraInputAttributes(['class' => 'tp-headline'])
                        ->live(onBlur: true)
                        // Only while it is new. A corrected title used to give
                        // the giveaway another address, and every link somebody
                        // had shared for points stopped working.
                        ->afterStateUpdated(fn (?string $state, $set, string $operation) => $operation === 'create'
                            ? $set('slug', Str::slug((string) $state).'-'.Str::lower(Str::random(6)))
                            : null),
                    TextInput::make('slug')
                        ->label('Address')
                        ->prefix('techplay.gg/giveaway/')
                        ->extraInputAttributes(['class' => 'tp-permalink'])
                        ->required()
                        ->unique(ignoreRecord: true)
                        ->disabledOn('edit')
                        ->helperText(fn (string $operation): ?string => $operation === 'edit' ? 'Fixed: people share this link for points.' : null),
                    RichEditor::make('description')
                        ->placeholder('What it is, and why we are giving it away.'),
                ]),

            Section::make('The prize')
                ->schema([
                    Grid::make(['default' => 1, 'md' => 3])->schema([
                        TextInput::make('prize_name')
                            ->label('Prize')
                            ->required()
                            ->placeholder('PlayStation 5')
                            ->columnSpan(['md' => 2]),
                        TextInput::make('prize_value')
                            ->label('Worth')
                            ->numeric()
                            ->minValue(0)
                            ->prefix('€'),
                    ]),
                    Repeater::make('prizeTiers')
                        ->label('More than one prize')
                        ->helperText('Leave it empty for one prize and one winner. The first is drawn first, and nobody wins twice.')
                        ->relationship()
                        ->orderColumn('sort_order')
                        ->schema([
                            Grid::make(['default' => 1, 'md' => 3])->schema([
                                TextInput::make('tier_name')
                                    ->label('Called')
                                    ->required()
                                    ->placeholder('First prize'),
                                TextInput::make('winner_count')
                                    ->label('How many win it')
                                    ->integer()
                                    ->required()
                                    ->default(1)
                                    ->minValue(1),
                                TextInput::make('min_points')
                                    ->label('Points needed')
                                    ->integer()
                                    ->minValue(0)
                                    ->default(0),
                            ]),
                            Textarea::make('prize_description')
                                ->label('What it is')
                                ->rows(2)
                                ->autosize(),
                        ])
                        ->defaultItems(0)
                        ->reorderable()
                        ->collapsible()
                        ->itemLabel(fn (array $state): string => ($state['tier_name'] ?? null) ?: 'New prize')
                        ->addActionLabel('Add a prize'),
                ]),

            Section::make('What people do for points')
                ->description('More points, better chance in the draw.')
                ->schema([
                    Repeater::make('tasks')
                        ->hiddenLabel()
                        ->relationship()
                        ->orderColumn('sort_order')
                        ->schema([
                            Grid::make(['default' => 1, 'md' => 3])->schema([
                                Select::make('type')
                                    ->label('Task')
                                    ->options(self::TASKS)
                                    ->native(false)
                                    ->required()
                                    ->live()
                                    ->afterStateUpdated(fn (?string $state, Get $get, $set) => blank($get('title')) && $state !== 'custom'
                                        ? $set('title', self::TASKS[$state] ?? null)
                                        : null),
                                TextInput::make('title')
                                    ->label('As readers see it')
                                    ->required(),
                                TextInput::make('points')
                                    ->integer()
                                    ->required()
                                    ->default(1)
                                    ->minValue(1)
                                    ->maxValue(100),
                            ]),
                            Grid::make(['default' => 1, 'md' => 2])->schema([
                                TextInput::make('url')
                                    ->label('Link')
                                    ->url()
                                    ->placeholder('https://'),
                                TextInput::make('description')
                                    ->label('How to do it')
                                    ->placeholder('Only if it is not obvious'),
                            ]),
                            Grid::make(['default' => 1, 'md' => 2])->schema([
                                Toggle::make('is_required')->label('Needed to enter at all'),
                                Toggle::make('is_repeatable')->label('Counts once every day'),
                            ]),
                        ])
                        ->defaultItems(0)
                        ->reorderable()
                        ->collapsible()
                        ->itemLabel(fn (array $state): string => (($state['title'] ?? null) ?: 'New task').', '.($state['points'] ?? 0).(($state['points'] ?? 0) == 1 ? ' point' : ' points'))
                        ->addActionLabel('Add a task'),
                ]),

            Section::make('Rules')
                ->schema([
                    Textarea::make('rules')
                        ->hiddenLabel()
                        ->placeholder('Who may enter, how the winner is drawn and how they get the prize.')
                        ->rows(5)
                        ->autosize(),
                ]),
        ], [
            Section::make('When')
                ->schema([
                    Placeholder::make('facts')
                        ->hiddenLabel()
                        ->visibleOn('edit')
                        ->content(fn (Giveaway $record): HtmlString => Words::facts([
                            'People in it' => number_format($record->getEntryCount()),
                            'Points together' => number_format($record->getTotalEntryPool()),
                            'Winner' => self::winners($record),
                        ])),
                    Select::make('status')
                        ->options(self::STATES)
                        ->default('draft')
                        ->native(false)
                        ->selectablePlaceholder(false)
                        ->required(),
                    DateTimePicker::make('starts_at')
                        ->label('Starts')
                        ->required()
                        ->native(false)
                        ->seconds(false)
                        ->default(now()),
                    DateTimePicker::make('ends_at')
                        ->label('Ends')
                        ->required()
                        ->native(false)
                        ->seconds(false)
                        ->after('starts_at')
                        ->helperText('Entries stop then. The winner is drawn by one of us.'),
                ]),

            Section::make('Who can enter')
                ->schema([
                    // The values are the model's own, so the filter on the site,
                    // the giveaway's page and this form cannot know different ones.
                    Grid::make(['default' => 1, 'sm' => 2, 'lg' => 1, '2xl' => 2])->schema([
                        self::facet('region'),
                        self::facet('entry_type'),
                        self::facet('platform'),
                        self::facet('prize_type'),
                    ]),
                    TextInput::make('max_entries_per_user')
                        ->label('Most points for one person')
                        ->integer()
                        ->minValue(1)
                        ->default(100),
                    Toggle::make('is_public')
                        ->label('On the giveaways page')
                        ->default(true),
                ]),

            Section::make('Cover')
                ->schema([
                    FileUpload::make('featured_image')
                        ->hiddenLabel()
                        ->image()
                        ->directory('giveaways')
                        ->maxSize(5120),
                ]),
            Section::make('Picture of the prize')
                ->schema([
                    FileUpload::make('prize_image')
                        ->hiddenLabel()
                        ->image()
                        ->directory('giveaways/prizes')
                        ->maxSize(5120),
                ]),

            Hidden::make('created_by')->default(fn () => auth()->id()),
        ]);
    }

    private static function facet(string $column): Select
    {
        return Select::make($column)
            ->label(Giveaway::FACET_LABELS[$column]['label'])
            ->options(Giveaway::FACET_LABELS[$column]['values'])
            ->placeholder('Not said')
            ->native(false);
    }

    /** Who won, by name: one person, or everybody a draw with several prizes picked. */
    private static function winners(Giveaway $giveaway): string
    {
        $names = $giveaway->winner_id
            ? [$giveaway->winner?->username ?? 'Somebody no longer here']
            : $giveaway->prizeTiers()->with('winners:id,username')->get()->flatMap->winners->pluck('username')->all();

        return match (true) {
            $names !== [] => implode(', ', $names),
            self::isDue($giveaway) => 'Waiting for the draw',
            default => 'Not drawn',
        };
    }

    /** Over, entered by somebody, and nobody has won it. */
    private static function isDue(Giveaway $giveaway): bool
    {
        return $giveaway->hasEnded() && $giveaway->status !== 'cancelled'
            && ! $giveaway->winner_announced_at && ! $giveaway->winner_id;
    }

    /**
     * Eager load the winner the table shows.
     *
     * Two rows today, so two extra queries — but the table draws
     * `winner.username` and nothing loaded it, and a giveaway list grows the
     * way giveaways do.
     */
    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->with('winner:id,username');
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->columns([
                ImageColumn::make('featured_image')
                    ->label('')
                    ->state(fn ($record): ?string => Shot::cut($record->featured_image, 256))
                    ->width('7.5rem')
                    ->imageHeight(54)
                    ->imageWidth(96)
                    ->extraImgAttributes(['class' => 'tp-thumb']),

                TextColumn::make('title')
                    ->label('Giveaway')
                    ->searchable()
                    ->weight(FontWeight::Medium)
                    ->wrap()
                    ->grow()
                    ->description(fn (Giveaway $record): HtmlString => Words::meta([
                        e($record->prize_name),
                        ($record->hasEnded() ? 'Ended ' : 'Ends ').$record->ends_at?->format('j M Y'),
                        self::isDue($record)
                            ? Words::mark('No winner drawn')
                            : ($record->winner ? 'Won by '.e($record->winner->username) : null),
                    ])),

                TextColumn::make('status')
                    ->badge()
                    ->visibleFrom('md')
                    // "Active" is what somebody set, not what is so: one that
                    // ran out in June still said it was running.
                    ->state(fn (Giveaway $record): string => $record->status === 'active' && $record->hasEnded()
                        ? 'Ended'
                        : (self::STATES[$record->status] ?? Words::from($record->status)))
                    ->color('gray'),

                TextColumn::make('entries_count')
                    ->label('Entries')
                    ->counts('entries')
                    ->numeric()
                    ->alignment(Alignment::End),
            ])
            ->recordActions([
                self::drawOne(),
                self::drawAll(),
                ActionGroup::make([
                    Action::make('onSite')
                        ->label('View on site')
                        ->icon('heroicon-o-arrow-top-right-on-square')
                        // Through the model, which alone knows the address. One
                        // written out by hand here had the listing's plural and
                        // opened a 404 every time.
                        ->url(fn (Giveaway $record): string => $record->getPublicUrl(), shouldOpenInNewTab: true),
                    self::copyLink(),
                    self::entrants(),
                    self::chooseByHand(),
                ])->color('gray'),
                EditAction::make(),
            ]);
    }

    public static function copyLink(): Action
    {
        return CopyAddress::make('copyLink', 'Copy link', fn (Giveaway $record): string => $record->getPublicUrl())
            ->icon('heroicon-o-link')
            ->color('gray');
    }

    public static function entrants(): Action
    {
        return Action::make('viewParticipants')
            ->label('Who entered')
            ->icon('heroicon-o-users')
            ->color('gray')
            ->modalHeading('Who entered')
            ->modalContent(fn (Giveaway $record) => view('filament.resources.giveaway.modals.participants-list', [
                'entries' => $record->entries()
                    ->with('user')
                    ->where('total_points', '>', 0)
                    ->orderByDesc('total_points')
                    ->get(),
                'totalPool' => $record->getTotalEntryPool(),
            ]))
            ->modalWidth('5xl')
            ->modalSubmitAction(false)
            ->modalCancelActionLabel('Close');
    }

    public static function drawOne(): Action
    {
        return Action::make('pickWinner')
            ->label('Draw the winner')
            ->extraAttributes(['class' => 'tp-word'])
            ->icon('heroicon-o-trophy')
            ->color('gray')
            ->requiresConfirmation()
            ->modalHeading('Draw the winner?')
            ->modalDescription('One person is drawn from everybody who entered, and more points give a better chance. They are told at once. A draw cannot be taken back.')
            ->modalSubmitActionLabel('Draw')
            ->visible(fn (Giveaway $record): bool => self::isDue($record) && ! $record->hasTiers())
            ->action(function (Giveaway $record) {
                try {
                    $winner = $record->pickWinner();
                } catch (AlreadyDrawn) {
                    self::sayDrawn();

                    return;
                }

                $winner
                    ? Notification::make()->title($winner->username.' won')->body('They have been told.')->success()->send()
                    : Notification::make()->title('There is nobody to draw')->body('Nobody has earned a point in it.')->warning()->send();
            });
    }

    public static function drawAll(): Action
    {
        return Action::make('pickWinnersByTiers')
            ->label('Draw the winners')
            ->extraAttributes(['class' => 'tp-word'])
            ->icon('heroicon-o-trophy')
            ->color('gray')
            ->requiresConfirmation()
            ->modalHeading('Draw the winners?')
            ->modalDescription('Every prize is drawn, from the first down, and nobody wins twice. The winners are told at once. A draw cannot be taken back.')
            ->modalSubmitActionLabel('Draw')
            ->visible(fn (Giveaway $record): bool => self::isDue($record) && $record->hasTiers())
            ->action(function (Giveaway $record) {
                try {
                    $won = array_sum(array_map('count', $record->pickWinnersByTiers()));
                } catch (AlreadyDrawn) {
                    self::sayDrawn();

                    return;
                }

                $won > 0
                    ? Notification::make()->title($won === 1 ? 'One winner drawn' : $won.' winners drawn')->body('They have been told.')->success()->send()
                    : Notification::make()->title('Nobody was drawn')->body('Nobody had the points any of the prizes asks for.')->warning()->send();
            });
    }

    public static function chooseByHand(): Action
    {
        return Action::make('manualWinner')
            ->label('Choose the winner by hand')
            ->icon('heroicon-o-hand-raised')
            ->color('gray')
            ->modalSubmitActionLabel('Name the winner')
            ->schema([
                Select::make('winner_id')
                    ->label('Winner')
                    ->options(fn (Giveaway $record): array => $record->entries()
                        ->with('user:id,username')
                        ->where('total_points', '>', 0)
                        ->orderByDesc('total_points')
                        ->get()
                        ->filter(fn ($entry): bool => $entry->user !== null)
                        ->mapWithKeys(fn ($entry): array => [$entry->user_id => $entry->user->username.', '.$entry->total_points.' points'])
                        ->all())
                    ->searchable()
                    ->required()
                    ->helperText('They are not told by the site. Write to them yourself.'),
            ])
            ->visible(fn (Giveaway $record): bool => self::isDue($record) && ! $record->hasTiers())
            ->action(function (Giveaway $record, array $data) {
                try {
                    $winner = $record->nameWinner((int) $data['winner_id']);
                } catch (AlreadyDrawn) {
                    self::sayDrawn();

                    return;
                }

                Notification::make()
                    ->title($winner->username.' won')
                    ->body('Write to them at '.$winner->email.'.')
                    ->success()
                    ->persistent()
                    ->send();
            });
    }

    /** Two people at the same draw, or one who pressed twice. */
    private static function sayDrawn(): void
    {
        Notification::make()->title('It has been drawn already')->body('Nothing was drawn again. Reload the page to see who won.')->warning()->send();
    }

    public static function getRelations(): array
    {
        return [];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListGiveaways::route('/'),
            'create' => Pages\CreateGiveaway::route('/create'),
            'edit' => Pages\EditGiveaway::route('/{record}/edit'),
        ];
    }
}
