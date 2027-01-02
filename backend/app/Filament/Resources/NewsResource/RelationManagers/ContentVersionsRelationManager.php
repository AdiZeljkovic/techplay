<?php

namespace App\Filament\Resources\NewsResource\RelationManagers;

use App\Models\ContentVersion;
use Filament\Actions\Action as TableAction;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Support\HtmlString;

class ContentVersionsRelationManager extends RelationManager
{
    protected static string $relationship = 'versions';

    protected static ?string $title = 'Version History';

    public function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('id')
                    ->label('#')
                    ->visibleFrom('md')
                    ->sortable(),
                TextColumn::make('title')
                    ->label('Title at save')
                    ->limit(60)
                    ->wrap()
                    // A phone has no column for who saved it, so the title carries the name.
                    ->description(fn (ContentVersion $record): ?HtmlString => $record->creator
                        ? new HtmlString('<span class="tp-phone">'.e($record->creator->username).'</span>')
                        : null),
                TextColumn::make('change_summary')
                    ->label('Note')
                    ->visibleFrom('md'),
                TextColumn::make('creator.username')
                    ->label('Saved by')
                    ->visibleFrom('md'),
                TextColumn::make('created_at')
                    ->label('Saved at')
                    ->since()
                    ->sortable(),
            ])
            ->defaultSort('created_at', 'desc')
            ->actions([
                TableAction::make('restore')
                    ->label('Restore')
                    ->icon('heroicon-o-arrow-uturn-left')
                    ->color('warning')
                    ->requiresConfirmation()
                    ->action(function (ContentVersion $record) {
                        $record->versionable->update([
                            'title' => $record->title,
                            'content' => $record->content,
                        ]);
                    }),
            ]);
    }
}
