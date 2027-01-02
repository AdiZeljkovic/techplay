<?php

namespace App\Filament\Resources;

use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\QuestResource\Pages;
use App\Models\Quest;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Support\HtmlString;

/**
 * Quests, which until now existed only as two seeder files.
 *
 * The criteria list below is not a guess: it is every string the application
 * actually passes to QuestService::progress(). A quest with a criteria type
 * outside this list can be created and displayed and will never once advance,
 * which is why this is a Select and not a text field.
 */
class QuestResource extends Resource
{
    protected static ?string $model = Quest::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-map';

    public static function getNavigationGroup(): ?string
    {
        return 'Gamification';
    }

    protected static ?int $navigationSort = 40;

    /** Every criteria the code emits, and what triggers it. */
    private const CRITERIA = [
        'game_added' => 'Game added to a collection',
        'game_completed' => 'Game marked completed',
        'game_rated' => 'Game rated',
        'list_published' => 'Game list published',
        'comment_posted' => 'Comment posted',
        'friend_made' => 'Friend request accepted',
        'article_published' => 'Article published',
        'review_published' => 'Review published',
        'daily_login' => 'Daily login (streak)',
        'streak_days' => 'Streak length reached',
        'platform_connected' => 'Steam, Xbox, PlayStation, GOG or Epic linked',
        'giveaway_entered' => 'Giveaway entered',
    ];

    private const BOARDS = [
        'daily' => 'Daily',
        'weekly' => 'Weekly',
        'monthly' => 'Monthly',
        'permanent' => 'Once',
    ];

    public static function form(Schema $schema): Schema
    {
        return Split::of($schema, [
            Section::make()
                ->extraAttributes(['class' => 'tp-story'])
                ->schema([
                    TextInput::make('name')
                        ->required()
                        ->maxLength(255)
                        ->extraInputAttributes(['class' => 'tp-headline']),
                    // NOT NULL in the schema — without this the form saves and the
                    // database refuses, which reads to the user as a broken panel.
                    Textarea::make('description')
                        ->label('What the member reads')
                        ->placeholder('What has to be done, in one sentence.')
                        ->required()
                        ->rows(2)
                        ->autosize(),
                ]),

            Section::make('Done by')
                ->schema([
                    Grid::make(['default' => 1, 'md' => 2])->schema([
                        Select::make('criteria_type')
                            ->label('What counts')
                            ->required()
                            ->native(false)
                            ->options(self::CRITERIA),
                        TextInput::make('criteria_value')
                            ->label('How many')
                            ->required()
                            ->integer()
                            ->default(1)
                            ->minValue(1),
                    ]),
                ]),
        ], [
            Section::make('On the board')
                ->schema([
                    Toggle::make('is_active')
                        ->label('Running')
                        ->default(true)
                        ->helperText('Off takes it from the board. What people earned with it stays theirs.'),
                    Select::make('type')
                        ->label('How often')
                        ->required()
                        ->default('permanent')
                        ->selectablePlaceholder(false)
                        ->native(false)
                        ->options(self::BOARDS),
                    TextInput::make('xp_reward')
                        ->label('XP for it')
                        ->required()
                        ->integer()
                        ->default(0)
                        ->minValue(0),
                    DateTimePicker::make('expires_at')
                        ->label('Ends')
                        ->native(false)
                        ->placeholder('Never'),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('name')
                    ->label('Quest')
                    ->searchable()
                    ->sortable()
                    ->weight(FontWeight::Medium)
                    ->wrap()
                    ->grow()
                    ->description(fn (Quest $record): HtmlString => Words::meta([
                        e((self::CRITERIA[$record->criteria_type] ?? Words::from($record->criteria_type))
                            .($record->criteria_value > 1 ? ': '.$record->criteria_value : '')),
                        $record->is_active ? null : Words::mark('Off'),
                        $record->expires_at?->isPast() ? Words::mark('Ended') : null,
                    ])),

                TextColumn::make('type')
                    ->label('How often')
                    ->visibleFrom('md')
                    ->sortable()
                    ->formatStateUsing(fn (?string $state): string => self::BOARDS[$state] ?? Words::from($state)),

                TextColumn::make('xp_reward')
                    ->label('XP')
                    ->numeric()
                    ->alignment(Alignment::End)
                    ->extraAttributes(['class' => 'tp-figure'])
                    ->sortable(),
            ])
            // Newest first: without a default sort the list came back in
            // insertion order, so a quest you just created landed on page
            // three behind two dozen seeded ones.
            ->defaultSort('id', 'desc')
            ->filters([
                SelectFilter::make('type')
                    ->label('How often')
                    ->options(self::BOARDS),
            ])
            ->recordActions([EditAction::make()]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListQuests::route('/'),
            'create' => Pages\CreateQuest::route('/create'),
            'edit' => Pages\EditQuest::route('/{record}/edit'),
        ];
    }
}
