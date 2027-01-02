<?php

namespace App\Filament\Resources;

use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\AchievementResource\Pages;
use App\Models\Achievement;
use App\Services\AchievementService;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Placeholder;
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
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Support\HtmlString;

class AchievementResource extends Resource
{
    protected static ?string $model = Achievement::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-trophy';

    public static function getNavigationGroup(): ?string
    {
        return 'Gamification';
    }

    protected static ?int $navigationSort = 20;

    /**
     * The trophy as the site draws it: one drawing for each, named after the
     * file the achievement has always carried. Keep in step with trophyArt() in
     * frontend/lib/trophies.ts.
     */
    public static function picture(?string $icon): ?string
    {
        return filled($icon)
            ? config('app.site_url').'/trophies/'.pathinfo((string) $icon, PATHINFO_FILENAME).'.svg'
            : null;
    }

    private static function takes(?string $condition, mixed $many): string
    {
        return (AchievementService::CONDITIONS[$condition] ?? Words::from($condition)).': '.number_format((int) $many);
    }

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
                    Textarea::make('description')
                        ->label('What the member reads')
                        ->placeholder('What has to be done for it, in one sentence.')
                        ->rows(2)
                        ->autosize()
                        ->maxLength(1000),
                ]),

            Section::make('Earned for')
                ->description('Given by itself the moment the count is reached. Somebody who has it keeps it, whatever changes here.')
                ->schema([
                    Grid::make(['default' => 1, 'md' => 2])->schema([
                        Select::make('criteria_type')
                            ->label('Condition')
                            // One that the service cannot count would never be
                            // given; the record's own is kept whatever it is.
                            ->options(fn (?Achievement $record): array => AchievementService::CONDITIONS
                                + ($record?->criteria_type ? [$record->criteria_type => Words::from($record->criteria_type)] : []))
                            ->native(false)
                            ->searchable()
                            ->required(),
                        TextInput::make('criteria_value')
                            ->label('How many')
                            ->required()
                            ->integer()
                            ->default(1)
                            ->minValue(1),
                    ]),
                ]),
        ], [
            Section::make('Trophy')
                ->schema([
                    Placeholder::make('look')
                        ->hiddenLabel()
                        ->content(fn ($get): HtmlString => new HtmlString(filled($get('icon_path'))
                            ? '<div class="tp-badgeart"><img src="'.e(self::picture($get('icon_path'))).'" alt=""></div>'
                            : '<div class="tp-media-empty">No picture yet.</div>')),
                    Select::make('icon_path')
                        ->label('Picture')
                        ->options(fn (): array => Achievement::query()->whereNotNull('icon_path')->orderBy('name')->pluck('name', 'icon_path')->all())
                        ->searchable()
                        ->native(false)
                        ->live()
                        ->helperText('The pictures are drawn for the site. A new trophy can borrow one until its own is drawn.'),
                    TextInput::make('points')
                        ->required()
                        ->integer()
                        ->minValue(0)
                        ->default(10)
                        ->helperText('Up to 75 is bronze, up to 250 silver, up to 500 gold, above that platinum.'),
                    Toggle::make('is_hidden')
                        ->label('Put away')
                        ->helperText('Not shown on the site and not given to anybody new.'),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('points', 'asc')
            ->defaultPaginationPageOption(50)
            ->columns([
                ImageColumn::make('icon_path')
                    ->label('')
                    ->state(fn (Achievement $record): ?string => self::picture($record->icon_path))
                    ->checkFileExistence(false)
                    ->width('5rem')
                    ->imageSize(44),
                TextColumn::make('name')
                    ->label('Achievement')
                    ->searchable()
                    ->sortable()
                    ->weight(FontWeight::Medium)
                    ->wrap()
                    ->grow()
                    ->description(fn (Achievement $record): HtmlString => Words::meta([
                        e(self::takes($record->criteria_type, $record->criteria_value)),
                        $record->is_hidden ? Words::mark('Put away') : null,
                    ])),
                TextColumn::make('points')
                    ->numeric()
                    ->alignment(Alignment::End)
                    ->extraAttributes(['class' => 'tp-figure'])
                    ->sortable(),
                TextColumn::make('users_count')
                    ->counts('users')
                    ->label('Earned by')
                    ->visibleFrom('md')
                    ->numeric()
                    ->alignment(Alignment::End)
                    ->extraAttributes(['class' => 'tp-figure'])
                    ->sortable(),
            ])
            ->filters([
                SelectFilter::make('criteria_type')
                    ->label('Earned for')
                    ->options(AchievementService::CONDITIONS),
            ])
            ->recordActions([EditAction::make()]);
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
            'index' => Pages\ListAchievements::route('/'),
            'create' => Pages\CreateAchievement::route('/create'),
            'edit' => Pages\EditAchievement::route('/{record}/edit'),
        ];
    }
}
