<?php

namespace App\Filament\Resources\OrderResource\RelationManagers;

use App\Models\OrderItem;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;

/**
 * What was bought, to be read and packed. It is a receipt: adding a line here
 * would change neither the total nor what PayPal was paid.
 */
class OrderItemsRelationManager extends RelationManager
{
    protected static string $relationship = 'items';

    protected static ?string $title = 'What was bought';

    public function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn (Builder $query) => $query->with('product'))
            ->paginated(false)
            ->columns([
                TextColumn::make('product.name')
                    ->wrap()
                    ->label('Product')
                    ->weight(FontWeight::Medium)
                    ->grow(),
                TextColumn::make('quantity')
                    ->label('How many')
                    ->numeric()
                    ->alignment(Alignment::End),
                TextColumn::make('price')
                    ->visibleFrom('md')
                    ->label('Each')
                    ->formatStateUsing(fn ($state): string => number_format((float) $state, 2).' KM')
                    ->alignment(Alignment::End),
                TextColumn::make('subtotal')
                    ->label('Together')
                    ->state(fn (OrderItem $record): string => number_format($record->price * $record->quantity, 2).' KM')
                    ->alignment(Alignment::End),
            ]);
    }
}
