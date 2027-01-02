<?php

namespace App\Filament\Resources\PageSeoResource\Schemas;

use App\Filament\Components\PageSearch;
use App\Filament\Components\Split;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;

/**
 * How one page looks where people find it.
 *
 * There was a box for keywords. Google has not read them since 2009, and the
 * row keeps whatever it has.
 */
class PageSeoForm
{
    public static function configure(Schema $schema): Schema
    {
        return Split::of($schema, [
            Section::make('On Google')
                ->schema(PageSearch::fields('meta_title', 'meta_description')),

            Section::make('When somebody shares it')
                ->description('On Facebook, Discord and the rest. Empty: the same words as on Google.')
                ->collapsed(fn ($record): bool => blank($record?->og_title) && blank($record?->og_description))
                ->schema([
                    TextInput::make('og_title')->label('Title')->maxLength(255),
                    Textarea::make('og_description')->label('Description')->rows(2)->autosize(),
                ]),
        ], [
            Section::make('Which page')
                ->schema([
                    TextInput::make('page_path')
                        ->label('Address')
                        ->prefix('techplay.gg')
                        ->placeholder('/about')
                        ->required()
                        ->unique(ignoreRecord: true)
                        ->startsWith(['/'])
                        ->live(onBlur: true)
                        ->disabledOn('edit')
                        ->helperText(fn (string $operation): string => $operation === 'edit'
                            ? 'Fixed: this wording belongs to this page.'
                            : 'A page that is already on the site. This does not make one.'),
                    TextInput::make('page_name')
                        ->label('What we call it')
                        ->placeholder('About us')
                        ->required()
                        ->maxLength(255),
                    Toggle::make('is_noindex')
                        ->label('Keep it off Google')
                        ->helperText('Readers still see the page.'),
                    TextInput::make('canonical_url')
                        ->label('The real page is somewhere else')
                        ->placeholder('Empty: this page is the real one')
                        ->url()
                        ->helperText('Only if the same content stands at another address. Google then shows that one.'),
                ]),
            Section::make('Picture when shared')
                ->schema([
                    FileUpload::make('og_image')
                        ->hiddenLabel()
                        ->image()
                        ->disk('public')
                        ->directory('seo')
                        ->helperText('1200 by 630 pixels.'),
                ]),
        ]);
    }
}
