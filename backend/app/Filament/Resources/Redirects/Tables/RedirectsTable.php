<?php

namespace App\Filament\Resources\Redirects\Tables;

use App\Filament\Components\Words;
use App\Models\Redirect;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Support\HtmlString;

class RedirectsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->columns([
                TextColumn::make('source_url')
                    ->label('Old address')
                    ->weight(FontWeight::Medium)
                    ->wrap()
                    ->extraCellAttributes(['class' => 'tp-wide'])
                    ->searchable()
                    ->description(fn (Redirect $record): HtmlString => Words::meta([
                        'Leads to '.e($record->target_url),
                        $record->note ? e($record->note === 'Auto: slug change' ? 'The address of an article changed' : $record->note) : null,
                        in_array($record->status_code, [302, 307], true) ? Words::mark('For now') : null,
                        $record->is_active ? null : Words::mark('Not in use'),
                    ])),
                TextColumn::make('created_at')
                    ->label('Since')
                    ->date()
                    ->visibleFrom('md')
                    ->sortable(),
            ])
            ->recordActions([EditAction::make()])
            ->toolbarActions([
                BulkActionGroup::make([
                    DeleteBulkAction::make(),
                ]),
            ]);
    }
}
