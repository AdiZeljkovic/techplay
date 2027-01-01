<?php

namespace App\Filament\Resources;

use App\Filament\Resources\PageSeoResource\Pages;
use App\Filament\Resources\PageSeoResource\Schemas\PageSeoForm;
use App\Models\PageSeo;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

class PageSeoResource extends Resource
{
    protected static ?string $model = PageSeo::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-document-text';

    public static function getModelLabel(): string
    {
        return 'page SEO';
    }

    public static function getPluralModelLabel(): string
    {
        return 'page SEO';
    }

    public static function getNavigationGroup(): ?string
    {
        return 'SEO & Marketing';
    }

    public static function getNavigationSort(): ?int
    {
        return 30;
    }

    public static function getNavigationLabel(): string
    {
        return 'Page SEO';
    }

    public static function form(Schema $schema): Schema
    {
        return PageSeoForm::configure($schema);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('page_path')
                    ->label('Path')
                    ->searchable()
                    ->sortable()
                    ->weight(FontWeight::Medium),
                TextColumn::make('page_name')
                    ->label('Name')
                    ->searchable(),
                TextColumn::make('meta_title')
                    ->label('Title')
                    ->limit(40)
                    ->tooltip(fn ($record) => $record->meta_title),
                TextColumn::make('meta_description')
                    ->label('Description')
                    ->limit(50)
                    ->toggleable(isToggledHiddenByDefault: true),
                TextColumn::make('is_noindex')
                    ->label('On Google')
                    ->badge()
                    ->formatStateUsing(fn ($state): string => $state ? 'Hidden' : 'Shown')
                    ->color(fn ($state): string => $state ? 'warning' : 'gray'),
                TextColumn::make('updated_at')
                    ->label('Updated')
                    ->since()
                    ->sortable(),
            ])
            ->defaultSort('page_path')
            ->actions([
                EditAction::make(),
                DeleteAction::make(),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListPageSeo::route('/'),
            'create' => Pages\CreatePageSeo::route('/create'),
            'edit' => Pages\EditPageSeo::route('/{record}/edit'),
        ];
    }
}
