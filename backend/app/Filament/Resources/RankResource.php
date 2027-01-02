<?php

namespace App\Filament\Resources;

use App\Filament\Components\Split;
use App\Filament\Resources\RankResource\Pages;
use App\Models\Rank;
use Filament\Actions\EditAction;
use Filament\Forms\Components\ColorPicker;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Support\HtmlString;

class RankResource extends Resource
{
    protected static ?string $model = Rank::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-arrow-trending-up';

    public static function getNavigationGroup(): ?string
    {
        return 'Gamification';
    }

    protected static ?int $navigationSort = 10;

    /** The badges are the site's own files, not uploads. */
    public static function picture(?string $icon): ?string
    {
        return filled($icon) ? (str_starts_with($icon, 'http') ? $icon : config('app.site_url').'/'.ltrim($icon, '/')) : null;
    }

    /** The bottom rung, where everybody starts. Without it a newcomer has no rank. */
    public static function isFirst(?Rank $rank): bool
    {
        return $rank !== null && (int) $rank->min_xp === 0;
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

                    TextInput::make('min_xp')
                        ->label('XP it starts at')
                        ->required()
                        ->integer()
                        ->minValue(fn (?Rank $record): int => self::isFirst($record) ? 0 : 1)
                        ->unique(ignoreRecord: true)
                        ->disabled(fn (?Rank $record): bool => self::isFirst($record))
                        ->helperText(fn (?Rank $record): string => self::isFirst($record)
                            ? 'Everybody starts here, so it stays at zero.'
                            : 'Somebody holds the rank from this much XP up to the next one. Saving moves everybody it affects.'),
                ]),
        ], [
            Section::make('Badge')
                ->schema([
                    Placeholder::make('look')
                        ->hiddenLabel()
                        ->content(fn ($get): HtmlString => new HtmlString(filled($get('icon'))
                            ? '<div class="tp-badgeart"><img src="'.e(self::picture($get('icon'))).'" alt=""></div>'
                            : '<div class="tp-media-empty">No badge yet.</div>')),
                    TextInput::make('icon')
                        ->label('Picture')
                        ->placeholder('/ranks/gold.webp')
                        ->maxLength(255)
                        ->datalist(fn (): array => Rank::query()->orderBy('min_xp')->pluck('icon')->filter()->all())
                        ->live(onBlur: true)
                        ->helperText('One of the pictures that come with the site.'),
                    ColorPicker::make('color')
                        ->label('Colour')
                        ->helperText('For the role on Discord.'),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('min_xp', 'asc')
            ->paginated(false)
            ->columns([
                ImageColumn::make('icon')
                    ->label('')
                    ->state(fn (Rank $record): ?string => self::picture($record->icon))
                    ->checkFileExistence(false)
                    ->width('5rem')
                    ->imageSize(44),
                TextColumn::make('name')
                    ->label('Rank')
                    ->weight(FontWeight::Medium)
                    ->grow()
                    ->searchable(),
                TextColumn::make('min_xp')
                    ->label('From XP')
                    ->numeric()
                    ->alignment(Alignment::End)
                    ->extraAttributes(['class' => 'tp-figure'])
                    ->sortable(),
                TextColumn::make('users_count')
                    ->counts('users')
                    ->label('Members')
                    ->numeric()
                    ->alignment(Alignment::End)
                    ->extraAttributes(['class' => 'tp-figure']),
            ])
            ->recordActions([EditAction::make()]);
    }

    public static function getRelations(): array
    {
        return [];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListRanks::route('/'),
            'create' => Pages\CreateRank::route('/create'),
            'edit' => Pages\EditRank::route('/{record}/edit'),
        ];
    }
}
