<?php

namespace App\Filament\Components;

use App\Models\PageSeo;
use App\Services\SeoCheck;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\View;

/**
 * How a section or a page of the site looks on Google: the wording, and the
 * result it makes. Categories and Page SEO write the same `page_seo` row, so
 * they ask for it with the same boxes.
 *
 * Nothing cuts what is typed. The old boxes did, at 60 and 160 characters, in
 * the middle of a pasted sentence and without a word.
 */
class PageSearch
{
    /** @return array<int, Component> */
    public static function fields(string $title, string $description): array
    {
        $length = fn (?string $text): int => mb_strlen(PageSeo::words((string) $text));

        return [
            View::make('filament.page-preview')->viewData([
                'titleField' => $title,
                'descriptionField' => $description,
            ]),

            TextInput::make($title)
                ->label('Title')
                ->placeholder('Empty: the title written into the page')
                ->rule('max:120')
                ->live(onBlur: true)
                ->hint(fn (?string $state): ?string => filled($state) ? $length($state).' / '.SeoCheck::TITLE : null)
                ->hintColor(fn (?string $state): string => $length($state) > SeoCheck::TITLE ? 'warning' : 'gray')
                ->helperText('Start with the words people type. Google cuts what is longer than the count allows.'),

            Textarea::make($description)
                ->label('Description')
                ->placeholder('Empty: the description written into the page')
                ->rows(2)
                ->autosize()
                ->rule('max:300')
                ->live(onBlur: true)
                ->hint(fn (?string $state): ?string => filled($state) ? $length($state).' / '.SeoCheck::DESCRIPTION : null)
                ->hintColor(fn (?string $state): string => $length($state) > SeoCheck::DESCRIPTION ? 'warning' : 'gray')
                ->helperText('{games} becomes the number of games we have, and {year} the year people are asking about.'),
        ];
    }
}
