<?php

namespace App\Filament\Resources;

use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\OrderResource\Pages;
use App\Filament\Resources\OrderResource\RelationManagers\OrderItemsRelationManager;
use App\Models\Order;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\HtmlString;

class OrderResource extends Resource
{
    /*
     * `refunded` is in both lists because the PayPal webhook writes it. Left
     * out, a refunded order opened with an empty box, and saving the form gave
     * it another status without a word.
     */
    private const STATES = [
        'pending' => 'New',
        'processing' => 'Being prepared',
        'completed' => 'Completed',
        'cancelled' => 'Cancelled',
        'refunded' => 'Refunded',
    ];

    private const PAYMENTS = [
        'pending' => 'Not paid yet',
        'paid' => 'Paid',
        'failed' => 'Failed',
        'refunded' => 'Refunded',
    ];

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

    protected static ?string $model = Order::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-shopping-bag';

    protected static ?int $navigationSort = 30;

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
        return parent::getEloquentQuery()->with(['user']);
    }

    public static function getNavigationGroup(): ?string
    {
        return 'Shop & Monetization';
    }

    public static function form(Schema $schema): Schema
    {
        return Split::of($schema, [
            Section::make('Where it goes')
                ->schema([
                    Textarea::make('shipping_address')
                        ->label('Address')
                        ->required()
                        ->rows(4)
                        ->autosize(),
                    Textarea::make('notes')
                        ->label('Note')
                        ->placeholder('What the customer asked for, or what we should remember.')
                        ->rows(3)
                        ->autosize(),
                ]),
        ], [
            Section::make('Where it stands')
                ->schema([
                    Select::make('status')
                        ->label('Order')
                        ->options(self::STATES)
                        ->selectablePlaceholder(false)
                        ->native(false)
                        ->required(),
                    Select::make('payment_status')
                        ->label('Payment')
                        ->options(self::PAYMENTS)
                        ->selectablePlaceholder(false)
                        ->native(false)
                        ->helperText('PayPal writes this by itself. Changing it here moves no money.'),
                    Placeholder::make('facts')
                        ->hiddenLabel()
                        ->content(fn (Order $record): HtmlString => Words::facts([
                            'Customer' => $record->user?->username ?? 'Somebody no longer here',
                            'E-mail' => $record->user?->email,
                            'Total' => number_format((float) $record->total_price, 2).' KM',
                            'Paid with' => $record->payment_method ? Words::from($record->payment_method) : null,
                            'Ordered' => $record->created_at?->format('j M Y, H:i'),
                        ])),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->columns([
                TextColumn::make('user.username')
                    ->label('Order')
                    ->placeholder('Somebody no longer here')
                    ->weight(FontWeight::Medium)
                    ->grow()
                    ->searchable()
                    ->description(fn (Order $record): string => 'Number '.$record->id.', '.$record->created_at?->format('j M Y')),
                TextColumn::make('status')
                    ->badge()
                    ->formatStateUsing(fn (?string $state): string => self::STATES[$state] ?? Words::from($state))
                    // With a default, because the first status this did not know
                    // took the whole list down with an UnhandledMatchError.
                    ->color(fn (?string $state): string => in_array($state, ['pending', 'processing'], true) ? 'warning' : 'gray'),
                TextColumn::make('payment_status')
                    ->label('Payment')
                    ->visibleFrom('md')
                    ->badge()
                    ->formatStateUsing(fn (?string $state): string => self::PAYMENTS[$state] ?? Words::from($state))
                    ->color(fn (?string $state): string => $state === 'failed' ? 'danger' : 'gray'),
                TextColumn::make('total_price')
                    ->label('Total')
                    ->formatStateUsing(fn ($state): string => number_format((float) $state, 2).' KM')
                    ->alignment(Alignment::End)
                    ->sortable(),
            ])
            ->filters([
                SelectFilter::make('status')->options(self::STATES),
                SelectFilter::make('payment_status')->label('Payment')->options(self::PAYMENTS),
            ])
            ->recordActions([EditAction::make()]);
    }

    public static function getRelations(): array
    {
        return [
            OrderItemsRelationManager::class,
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListOrders::route('/'),
            'edit' => Pages\EditOrder::route('/{record}/edit'),
        ];
    }
}
