<?php

namespace App\Filament\Components;

use App\Support\Copy;
use Filament\Forms\Components\RichEditor;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\Section;
use Illuminate\Support\Str;

/**
 * Writing: the headline, the standfirst, the address and the text. One copy for
 * all four kinds of piece; they used to have one each, and drifted apart.
 *
 * The limits are advice here, not a wall. `maxLength` puts the attribute on the
 * field and the browser drops whatever is past it without a word: fourteen
 * published headlines end at exactly a hundred characters, one of them with "but
 * in a smaller". The form refuses what is far too long and says so.
 */
class ArticleEditorFields
{
    /**
     * @param  string  $urlPrefix  what goes in front of the slug, e.g. `techplay.gg/news/`
     * @param  string  $noun  what this thing is called in placeholder text
     * @param  string  $attachmentsDirectory  where images dropped into the body are stored
     * @return array<int, Component>
     */
    public static function make(
        string $urlPrefix,
        string $noun = 'article',
        string $attachmentsDirectory = 'articles/content',
    ): array {
        return [
            Section::make()
                ->extraAttributes(['class' => 'tp-story'])
                ->schema([
                    /*
                     * A textarea that grows, so a long headline is read whole.
                     * It stays one line of text: Enter does nothing, and a
                     * pasted break is a space.
                     */
                    Textarea::make('title')
                        ->label('Headline')
                        ->placeholder($noun === 'guide' ? 'What it explains, in one line' : 'What happened, in one line')
                        ->rows(1)
                        ->autosize()
                        ->dehydrateStateUsing(fn (?string $state) => Str::squish((string) $state))
                        ->required()
                        ->rule('max:160')
                        ->validationAttribute('headline')
                        ->live(onBlur: true)
                        // Only while it is new: correcting the headline of a
                        // piece that is out must not move its address.
                        ->afterStateUpdated(function (string $operation, $state, $set) {
                            if ($operation === 'create') {
                                $set('slug', static::slug((string) $state));
                            }
                        })
                        ->extraInputAttributes(['class' => 'tp-headline', 'x-on:keydown.enter.prevent' => ''], merge: true)
                        ->hint(fn ($state) => filled($state) ? mb_strlen((string) $state).' characters' : null)
                        ->hintColor('gray'),

                    Textarea::make('excerpt')
                        ->label('Standfirst')
                        ->placeholder('Two lines that make somebody open it. Search, cards and shares all print them.')
                        ->rows(2)
                        ->autosize()
                        ->rule('max:300')
                        ->validationAttribute('standfirst')
                        ->live(onBlur: true)
                        ->extraInputAttributes(['class' => 'tp-standfirst'], merge: true)
                        ->hint(fn ($state) => filled($state) ? mb_strlen((string) $state).' / 160' : null)
                        ->hintColor(fn ($state) => mb_strlen((string) $state) > 170 ? 'warning' : 'gray'),

                    TextInput::make('slug')
                        ->label('Address')
                        ->prefix($urlPrefix)
                        ->required()
                        ->unique(ignoreRecord: true)
                        ->live(onBlur: true)
                        ->extraInputAttributes(['class' => 'tp-permalink'], merge: true),
                ]),

            Section::make()
                ->extraAttributes(['class' => 'tp-text'])
                ->schema([
                    RichEditor::make('content')
                        ->hiddenLabel()
                        ->placeholder('Write the '.$noun.' here. A video or post address on its own line becomes the video or the post.')
                        ->required()
                        // The checks below read the text when the cursor leaves it.
                        ->live(onBlur: true)
                        // In groups, because the bar wraps between groups and
                        // not inside one.
                        ->toolbarButtons([
                            ['h2', 'h3', 'blockquote'],
                            ['bold', 'italic', 'underline', 'strike', 'link'],
                            ['bulletList', 'orderedList'],
                            ['attachFiles', 'table', 'codeBlock'],
                            ['alignStart', 'alignCenter', 'alignEnd', 'alignJustify'],
                            ['undo', 'redo'],
                        ])
                        ->fileAttachmentsDisk('public')
                        ->fileAttachmentsDirectory($attachmentsDirectory)
                        ->helperText(fn ($state): ?string => static::length($state)),
                ]),
        ];
    }

    /** The headline as an address, ended on a whole word. */
    public static function slug(string $headline): string
    {
        $slug = Str::slug($headline);

        return strlen($slug) <= 75 ? $slug : Str::beforeLast(substr($slug, 0, 76), '-');
    }

    /** How long it is, counted when the cursor leaves the text. */
    private static function length(mixed $content): ?string
    {
        $words = is_string($content) ? Copy::words($content) : 0;

        return $words === 0 ? null : number_format($words).' words, '.Copy::readingMinutes($content).' min read';
    }
}
