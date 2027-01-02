<?php

namespace App\Filament\Resources;

use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\ProductResource\Pages;
use App\Models\Product;
use App\Support\Shot;
use Filament\Actions\EditAction;
use Filament\Forms\Components\FileUpload;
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
use Filament\Tables\Table;
use Illuminate\Support\HtmlString;
use Illuminate\Support\Str;

class ProductResource extends Resource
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

    protected static ?string $model = Product::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-cube';

    protected static ?int $navigationSort = 20;

    public static function getNavigationGroup(): ?string
    {
        return 'Shop & Monetization';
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
                        ->extraInputAttributes(['class' => 'tp-headline'])
                        ->live(onBlur: true)
                        // Only while it is new: a better name must not move the
                        // page somebody has saved or been sent.
                        ->afterStateUpdated(fn (?string $state, $set, string $operation) => $operation === 'create'
                            ? $set('slug', Str::slug((string) $state))
                            : null),
                    TextInput::make('slug')
                        ->label('Address')
                        ->prefix('techplay.gg/shop/')
                        ->extraInputAttributes(['class' => 'tp-permalink'])
                        ->required()
                        ->unique(ignoreRecord: true)
                        ->disabledOn('edit')
                        ->helperText(fn (string $operation): ?string => $operation === 'edit' ? 'Fixed, so that links to it stay good.' : null),
                    Textarea::make('description')
                        ->placeholder('What it is, what it is made of, which sizes there are.')
                        ->rows(6)
                        ->autosize(),
                ]),
        ], [
            Section::make('On sale')
                ->schema([
                    Toggle::make('is_active')
                        ->label('In the shop')
                        ->default(true)
                        ->helperText('Off takes it from the shop. Orders that have it stay as they are.'),
                    Grid::make(['default' => 2])->schema([
                        TextInput::make('price')
                            ->numeric()
                            ->minValue(0)
                            ->prefix('KM')
                            ->required(),
                        TextInput::make('stock')
                            ->label('In stock')
                            ->integer()
                            ->minValue(0)
                            ->default(0)
                            ->required(),
                    ]),
                ]),
            Section::make('Picture')
                ->schema([
                    FileUpload::make('image_url')
                        ->hiddenLabel()
                        ->image()
                        ->directory('products')
                        ->visibility('public'),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('name', 'asc')
            ->columns([
                ImageColumn::make('image_url')
                    ->label('')
                    ->state(fn ($record): ?string => Shot::cut($record->image_url, 256))
                    ->width('7.5rem')
                    ->imageHeight(54)
                    ->imageWidth(96)
                    ->extraImgAttributes(['class' => 'tp-thumb tp-thumb--whole']),
                TextColumn::make('name')
                    ->label('Product')
                    ->searchable()
                    ->sortable()
                    ->weight(FontWeight::Medium)
                    ->wrap()
                    ->grow()
                    ->description(fn (Product $record): HtmlString => Words::meta([
                        $record->stock > 0 ? $record->stock.' in stock' : Words::mark('Sold out'),
                        $record->is_active ? null : Words::mark('Not in the shop'),
                    ])),
                TextColumn::make('price')
                    ->formatStateUsing(fn ($state): string => number_format((float) $state, 2).' KM')
                    ->alignment(Alignment::End)
                    ->sortable(),
            ])
            ->recordActions([EditAction::make()]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListProducts::route('/'),
            'create' => Pages\CreateProduct::route('/create'),
            'edit' => Pages\EditProduct::route('/{record}/edit'),
        ];
    }
}
