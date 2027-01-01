<?php

namespace App\Filament\Components;

use App\Models\Media;
use App\Services\AltTextService;
use Filament\Actions\Action;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\HtmlString;

class MediaPickerFields
{
    /**
     * What belongs in a picker for article art.
     *
     * Two exclusions, both from reading the 36 rows that were in there:
     *
     * **Avatars.** Eight of them, offered as candidates for a news hero. They
     * are somebody's profile picture; they are not cover art and never will be.
     *
     * **WebP derivatives.** `ImageOptimizationService` wrote `x.webp` next to
     * `x.jpg` — it was deleted on 29 Aug 2026, having not run since January, but
     * what it wrote is still on disk. `media:sync` walked that disk creating a
     * row per *file* — so
     * all 18 pictures in the library appeared twice, as two entries with two
     * unreadable names that happened to be the same picture. A conversion is a
     * property of an image, not another image; `webp_path` is the column for it.
     */
    protected static function libraryQuery(): Builder
    {
        return Media::query()
            ->where('mime_type', 'like', 'image/%')
            // `collection` is NOT NULL on this table, so this needs no null arm.
            ->where('collection', '<>', 'avatars')
            /*
             * And the responsive crops. `_thumb`, `_medium`, `_large` beside
             * every processed image — 294 of the 1,461 rows when this was
             * written. `escape '\'` because `_` is a LIKE wildcard, and both
             * PostgreSQL and SQLite honour it.
             */
            ->where(function ($query) {
                foreach (['thumb', 'small', 'medium', 'large', 'xl', 'xxl'] as $size) {
                    $query->whereRaw("lower(path) not like ? escape '\'", ['%\_'.$size.'.%']);
                }
            })
            /*
             * Belt and braces after `media:tidy`: if a derivative row ever
             * reappears, it still does not show up as a second picture.
             *
             * Written with `substr` and `||` rather than `regexp_replace`
             * because this query runs on PostgreSQL in production and on SQLite
             * in the test suite, and only one of those has the latter.
             */
            /*
             * Parenthesised, and that is not cosmetic: an unwrapped `or` inside
             * `whereRaw` is appended at the top level, so `A and B and X or Y`
             * binds as `(A and B and X) or Y` — and `Y` is true for every
             * non-WebP row, which quietly made the whole `where` clause always
             * true. It shipped avatars into the picker until the count was read
             * back.
             */
            ->whereRaw("(lower(path) not like '%.webp' or not exists (
                select 1 from media m2 where m2.path in (
                    substr(media.path, 1, length(media.path) - 5) || '.jpg',
                    substr(media.path, 1, length(media.path) - 5) || '.jpeg',
                    substr(media.path, 1, length(media.path) - 5) || '.png'
                )
            ))")
            ->orderByDesc('created_at');
    }

    /**
     * A row as one option: the picture, its name, and where it came from.
     *
     * It is printed as HTML, so everything variable here goes through `e()`.
     *
     * @param  Collection<int, Media>  $media
     * @return array<string, string>
     */
    protected static function libraryOptions($media): array
    {
        return $media->mapWithKeys(function (Media $item) {

            $meta = array_filter([
                $item->collection,
                $item->width && $item->height ? $item->width.'×'.$item->height : null,
                $item->created_at?->format('j M Y'),
            ]);

            $label = '<span class="tp-shot">'
                .'<img src="'.e($item->thumb_url).'" alt="" loading="lazy">'
                .'<span class="tp-shot__name">'.e($item->display_name).'</span>'
                .'<span class="tp-shot__facts">'.e(implode(' · ', $meta)).'</span>'
                .'</span>';

            return [$item->path => $label];
        })->toArray();
    }

    /**
     * The newest pictures, or the ones that answer to a word.
     *
     * The search runs in the database over the title, the original file name and
     * the path, so it reaches past the pictures on the screen.
     *
     * @return array<string, HtmlString>
     */
    protected static function library(?string $search): array
    {
        $query = static::libraryQuery()->limit(48);

        if (filled($search)) {
            $term = '%'.mb_strtolower(str_replace(['%', '_'], ['\%', '\_'], trim($search))).'%';

            $query->where(fn ($q) => $q
                ->whereRaw("lower(title) like ? escape '\'", [$term])
                ->orWhereRaw("lower(original_name) like ? escape '\'", [$term])
                ->orWhereRaw("lower(path) like ? escape '\'", [$term]));
        }

        return array_map(fn (string $label) => new HtmlString($label), static::libraryOptions($query->get()));
    }

    /**
     * The cover: the picture itself, where it comes from, and what is in it.
     *
     * It stands first in the side column. It was the third tab, so a piece with
     * no picture looked the same on screen as one that had it.
     */
    public static function make(
        string $pathField = 'featured_image_url',
        ?string $altField = 'featured_image_alt',
        string $collection = 'articles',
        bool $withVideo = true,
    ): Section {
        $elsewhere = array_filter([
            /*
             * `guides` has no `featured_video_url`, so on that screen a pasted
             * YouTube link went nowhere. Only offered where a column keeps it.
             */
            $withVideo ? TextInput::make('featured_video_url')
                ->label('Video')
                ->placeholder('https://www.youtube.com/watch?v=…')
                ->helperText('YouTube or Vimeo. It plays in place of the picture at the top.')
                ->url() : null,

            TextInput::make($pathField)
                ->label('Picture address')
                ->helperText('Filled in by Upload and Library. Paste an address here to use a picture from elsewhere.')
                ->live(onBlur: true)
                ->extraInputAttributes(['class' => 'tp-permalink'], merge: true),
        ]);

        return Section::make('Cover')
            ->extraAttributes(['class' => 'tp-cover'])
            ->schema([
                Placeholder::make('_current_image_preview')
                    ->hiddenLabel()
                    ->content(function ($get) use ($pathField): HtmlString {
                        $path = (string) $get($pathField);

                        if ($path === '') {
                            return new HtmlString('<div class="tp-media-empty">No picture yet. 1200×630 or wider.</div>');
                        }

                        $url = str_starts_with($path, 'http') ? $path : Storage::disk('public')->url($path);

                        return new HtmlString('<div class="tp-media-preview"><img src="'.e($url).'" alt=""></div>');
                    }),

                Actions::make([
                    Action::make('upload_new')
                        ->label('Upload')
                        ->color(fn ($get): string => filled($get($pathField)) ? 'gray' : 'primary')
                        ->modalHeading('Upload a picture')
                        ->modalWidth('lg')
                        ->schema([
                            FileUpload::make('new_image')
                                ->label('File')
                                ->image()
                                ->disk('public')
                                ->directory($collection)
                                ->storeFileNamesIn('new_image_original_name')
                                ->imageEditor()
                                ->imageEditorAspectRatios(['16:9', '4:3', '1:1'])
                                ->maxSize(2048)
                                ->required()
                                ->helperText('1200×630 or wider, up to 2 MB.'),

                            TextInput::make('new_image_alt')
                                ->label('Alt text')
                                ->placeholder('What is in the picture?')
                                ->helperText('Read aloud by screen readers, and read by Google.'),
                        ])
                        ->modalSubmitActionLabel('Use this picture')
                        ->action(function (array $data, $get, $set) use ($pathField, $altField, $collection) {
                            if (empty($data['new_image'])) {
                                return;
                            }

                            $path = $data['new_image'];
                            $original = $data['new_image_original_name'] ?? null;

                            $set($pathField, $path);

                            /*
                             * A description, offered rather than demanded.
                             *
                             * Whatever was typed wins. Failing that, the name the
                             * file arrived with, if that name is language — and
                             * failing that, the headline of the piece it is going
                             * on. `suggest()` returns null rather than deriving
                             * something from a storage identifier, so an empty alt
                             * stays empty instead of becoming
                             * `Keq5Kw66Wjgtkv4Kbrh7Weh4`.
                             */
                            $alt = AltTextService::suggest(
                                $original,
                                (string) $get('title'),
                                $data['new_image_alt'] ?? null,
                            );

                            if ($altField && filled($alt)) {
                                $set($altField, $alt);
                            }

                            // Into the library, so the next article can reuse it.
                            Media::keep($path, $original, $alt, $collection);
                        }),

                    /*
                     * Pictures to look through, not names to read: a dropdown
                     * showed them the size of a stamp, six at a time.
                     */
                    Action::make('choose_from_library')
                        ->label('Library')
                        ->color('gray')
                        ->modalHeading('Media library')
                        ->modalWidth('5xl')
                        ->schema([
                            TextInput::make('search')
                                ->hiddenLabel()
                                ->placeholder('Search by name')
                                ->prefixIcon('heroicon-o-magnifying-glass')
                                ->live(debounce: 400)
                                // What was picked may no longer be on the screen.
                                ->afterStateUpdated(fn ($set) => $set('selected_path', null))
                                ->dehydrated(false),

                            Radio::make('selected_path')
                                ->hiddenLabel()
                                ->validationAttribute('picture')
                                ->required()
                                ->options(fn ($get): array => static::library($get('search')))
                                ->helperText(fn ($get): string => match (true) {
                                    filled($get('search')) && static::library($get('search')) === [] => 'No picture with that name.',
                                    filled($get('search')) => 'At most 48, newest first.',
                                    default => 'The newest 48. Search to reach the rest.',
                                })
                                ->extraAttributes(['class' => 'tp-shots']),
                        ])
                        ->action(function (array $data, $set) use ($pathField, $altField) {
                            if (empty($data['selected_path'])) {
                                return;
                            }

                            $set($pathField, $data['selected_path']);

                            // Carry the alt text across, so a picture described once
                            // stays described.
                            if ($altField) {
                                $alt = Media::where('path', $data['selected_path'])->value('alt_text');

                                if (filled($alt)) {
                                    $set($altField, $alt);
                                }
                            }
                        })
                        ->modalSubmitActionLabel('Use this picture'),

                    Action::make('clear_image')
                        ->label('Remove')
                        ->color('gray')
                        ->requiresConfirmation()
                        ->modalHeading('Remove the cover?')
                        ->modalDescription('The picture stays in the library.')
                        ->action(function ($set) use ($pathField, $altField) {
                            $set($pathField, null);

                            if ($altField) {
                                $set($altField, null);
                            }
                        })
                        ->visible(fn ($get) => filled($get($pathField))),
                ])->key('cover'),

                ...($altField ? [
                    TextInput::make($altField)
                        ->label('Alt text')
                        ->placeholder('What is in the picture?')
                        ->helperText('Read aloud by screen readers, and read by Google.')
                        ->live(onBlur: true),
                ] : []),

                Section::make($withVideo ? 'Video, or a picture from elsewhere' : 'A picture from elsewhere')
                    ->compact()
                    ->collapsed()
                    ->extraAttributes(['class' => 'tp-more'])
                    ->schema(array_values($elsewhere)),
            ]);
    }
}
