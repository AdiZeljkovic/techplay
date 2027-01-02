<?php

namespace App\Filament\Resources;

use App\Filament\Components\Words;
use App\Filament\Resources\PageSeoResource\Pages;
use App\Filament\Resources\PageSeoResource\Schemas\PageSeoForm;
use App\Models\PageSeo;
use App\Services\SeoCheck;
use Filament\Actions\EditAction;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\TernaryFilter;
use Filament\Tables\Table;
use Illuminate\Support\HtmlString;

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
            ->defaultSort('page_path')
            ->columns([
                TextColumn::make('page_name')
                    ->label('Page')
                    ->weight(FontWeight::Medium)
                    ->searchable(['page_name', 'page_path', 'meta_title'])
                    ->description(fn (PageSeo $record): HtmlString => Words::meta([
                        e($record->page_path),
                        $record->is_noindex ? Words::mark('Not on Google') : null,
                    ])),
                TextColumn::make('meta_title')
                    ->label('Title on Google')
                    ->placeholder('The one written into the page')
                    ->visibleFrom('md')
                    ->wrap()
                    ->grow()
                    ->formatStateUsing(fn (string $state): string => PageSeo::words($state))
                    ->description(fn (PageSeo $record): ?HtmlString => mb_strlen(PageSeo::words((string) $record->meta_title)) > SeoCheck::TITLE
                        ? new HtmlString(Words::mark('Google will cut it'))
                        : null),
            ])
            ->filters([
                TernaryFilter::make('is_noindex')
                    ->label('On Google')
                    ->trueLabel('Kept off')
                    ->falseLabel('Shown'),
            ])
            ->recordActions([EditAction::make()]);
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
