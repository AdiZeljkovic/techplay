<?php

namespace App\Filament\Components;

use App\Models\Game;
use App\Models\Guide;
use App\Models\Media;
use App\Services\ImageDimensionService;
use App\Services\OwnLinks;
use App\Services\SeoCheck;
use App\Support\PerRequest;
use Filament\Actions\Action;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Text;
use Filament\Schemas\Components\View;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\HtmlString;

/**
 * The SEO section under the text, shared by all four kinds of piece.
 *
 * It was a tab in the narrow column: five fields and a score, behind a click,
 * beside text nobody could see at the same time. It stands under the article
 * now, as wide as the article, and the button that leads to it floats beside
 * "Publish now" with the score on it.
 *
 * What is judged, and why, is in `SeoCheck`. What can be linked is in
 * `OwnLinks`. This class only asks them and draws the answers.
 */
class SeoFields
{
    /**
     * @param  string  $path  the section's part of the address, e.g. `news`
     * @param  string  $titleField  column the search title is stored in: `articles` calls it `meta_title`, `guides` calls it `seo_title`
     * @param  string  $descriptionField  likewise for the description
     */
    public static function section(string $path, string $titleField = 'meta_title', string $descriptionField = 'meta_description'): Section
    {
        $state = fn ($get, ?Model $record): array => static::state($get, $record, $titleField, $descriptionField, $path);

        return Section::make('SEO')
            ->id('seo')
            ->extraAttributes(['class' => 'tp-search'])
            ->columns(['default' => 1, 'xl' => 5])
            ->schema([
                Group::make([
                    View::make('filament.search-preview')->viewData([
                        'path' => $path,
                        'titleField' => $titleField,
                        'descriptionField' => $descriptionField,
                    ]),

                    TextInput::make('focus_keyword')
                        ->label('Search phrase')
                        ->placeholder('gta 6 release date')
                        ->helperText('What somebody types into Google to find this. Two to four words work better than one.')
                        ->live(onBlur: true),

                    TagsInput::make('related_phrases')
                        ->label('Also searched as')
                        ->placeholder('Type one and press Enter')
                        ->helperText('Two to five other searches this piece answers. Google does not read this list: it reads the text, and the check says which of them the text still misses.')
                        ->suggestions(fn ($get): array => static::suggestions($get, $path))
                        ->rule('max:5')
                        ->live(),

                    TextInput::make($titleField)
                        ->label('SEO title')
                        ->placeholder('Empty: the headline is used')
                        ->rule('max:120')
                        ->live(onBlur: true)
                        ->hint(fn ($state) => filled($state) ? mb_strlen((string) $state).' / '.SeoCheck::TITLE : null)
                        ->hintColor(fn ($state) => mb_strlen((string) $state) > SeoCheck::TITLE ? 'warning' : 'gray')
                        ->helperText(fn ($get, $state) => match (true) {
                            filled($state) && trim((string) $state) !== trim((string) $get('title')) && SeoCheck::title($get('title'), $state) === trim((string) $get('title')) => 'This is only the start of the headline, so the site sends the whole headline instead. Say it in full in '.SeoCheck::TITLE.' characters.',
                            mb_strlen((string) $get('title')) > SeoCheck::TITLE => 'The headline is longer than Google shows. Say the same here in '.SeoCheck::TITLE.' characters, with the phrase near the start.',
                            default => 'Only for when the headline reads badly in search.',
                        }),

                    Textarea::make($descriptionField)
                        ->label('Meta description')
                        ->placeholder('Empty: the standfirst is used')
                        ->rows(2)
                        ->autosize()
                        ->rule('max:300')
                        ->live(onBlur: true)
                        ->hint(fn ($state) => filled($state) ? mb_strlen((string) $state).' / '.SeoCheck::DESCRIPTION : null)
                        ->hintColor(fn ($state) => mb_strlen((string) $state) > SeoCheck::DESCRIPTION ? 'warning' : 'gray'),

                    Section::make('More')
                        ->compact()
                        ->collapsed()
                        ->extraAttributes(['class' => 'tp-more'])
                        ->schema([
                            TextInput::make('canonical_url')
                                ->label('Canonical URL')
                                ->placeholder('https://…')
                                ->url()
                                ->helperText('Only when this piece was published somewhere else first. Empty means this page is the original.'),

                            Toggle::make('is_noindex')
                                ->label('Hide from search engines')
                                ->helperText('The page stays on the site but out of Google.')
                                ->live(),
                        ]),
                ])->columnSpan(['default' => 1, 'xl' => 3]),

                Group::make([
                    Placeholder::make('seo_analysis')
                        ->hiddenLabel()
                        ->content(fn ($get, ?Model $record): HtmlString => static::readout(SeoCheck::run($state($get, $record)))),

                    Actions::make(fn ($get, ?Model $record): array => static::links($get, $record))
                        ->key('own_links')
                        ->label('Link to our own pages')
                        ->extraAttributes(['class' => 'tp-links']),

                    Text::make(fn (?Model $record): string => static::leadHere($record))
                        ->visible(fn (?Model $record): bool => $record?->getOriginal('status') === 'published')
                        ->extraAttributes(['class' => 'tp-links__count']),

                    Actions::make(fn (?Model $record): array => static::incoming($record))
                        ->key('incoming_links')
                        ->label('Add a link to this page in')
                        ->visible(fn (?Model $record): bool => $record?->getOriginal('status') === 'published')
                        ->extraAttributes(['class' => 'tp-links']),
                ])->columnSpan(['default' => 1, 'xl' => 2]),
            ]);
    }

    /**
     * Everything the check looks at, gathered from a form in one place, so the
     * score on the button and the list in the section cannot disagree.
     *
     * @return array<string, mixed>
     */
    public static function state(callable $get, ?Model $record = null, string $titleField = 'meta_title', string $descriptionField = 'meta_description', string $kind = 'news'): array
    {
        $cover = $get('featured_image_url');

        return [
            'kind' => $kind,
            'title' => $get('title'),
            'slug' => $get('slug'),
            'excerpt' => $get('excerpt'),
            'content' => $get('content'),
            'meta_title' => $get($titleField),
            'meta_description' => $get($descriptionField),
            'focus_keyword' => $get('focus_keyword'),
            'related_phrases' => $get('related_phrases'),
            'featured_image_url' => $cover,
            'featured_image_alt' => $get('featured_image_alt'),
            // `guides` keeps no alt text, so nobody there can add one.
            'takes_alt' => $titleField === 'meta_title',
            'is_noindex' => (bool) $get('is_noindex'),
            'is_live' => $record?->getOriginal('status') === 'published',
            'cover_width' => static::coverWidth($cover),
            ...OwnLinks::rivals((string) $get('focus_keyword'), (string) $get('content'), $record),
        ];
    }

    private static function coverWidth(mixed $cover): ?int
    {
        if (! is_string($cover) || $cover === '') {
            return null;
        }

        return PerRequest::remember("seo.cover:{$cover}", function () use ($cover): ?int {
            $images = app(ImageDimensionService::class);

            return Media::query()->where('path', $images->toDiskPath($cover))->value('width')
                ?? ($images->measure($cover)[0] ?? null);
        });
    }

    /**
     * The shapes people's searches take, on this piece's own game or phrase.
     * A start for the list, not a count of anything: we have no search volumes.
     *
     * @return array<int, string>
     */
    private static function suggestions(callable $get, string $kind): array
    {
        $about = $get('game_id') ? Game::query()->whereKey((int) $get('game_id'))->value('name') : null;
        $about = mb_strtolower(trim((string) ($about ?? $get('focus_keyword'))));

        return $about === '' ? [] : array_map(fn (string $shape): string => str_replace('*', $about, $shape), match ($kind) {
            'reviews' => ['is * worth it', '* review', '* length', '* performance', '* platforms'],
            'guides' => ['how to play *', '* tips', '* walkthrough', '* best build', '* beginner guide'],
            'hardware' => ['* price', '* specs', '* release date', '* vs', 'is * worth it'],
            default => ['* release date', '* price', '* platforms', '* trailer', '* gameplay'],
        });
    }

    private static function leadHere(?Model $record): string
    {
        $count = $record === null ? 0 : OwnLinks::incoming($record)['count'];

        return match ($count) {
            0 => 'None of our pieces lead here yet.',
            1 => 'One of our pieces leads here.',
            default => "{$count} of our pieces lead here.",
        };
    }

    /**
     * Older pieces that could lead to this one. Pressing one changes a piece
     * that is already on the site, so it asks first.
     *
     * @return array<Action>
     */
    private static function incoming(?Model $record): array
    {
        if ($record === null) {
            return [];
        }

        return OwnLinks::incoming($record)['offers']->map(fn (Model $other): Action => Action::make('from-'.($other instanceof Guide ? 'guide-' : 'article-').$other->getKey())
            ->label(new HtmlString('<span class="tp-links__page">'.e($other->title).'<small>'.e(Desk::of($other)['name'] ?? '').', '.e((string) $other->published_at?->format('j M Y')).'</small></span>'))
            ->icon('heroicon-m-plus')
            ->color('gray')
            ->requiresConfirmation()
            ->modalHeading('Add a link in that piece?')
            ->modalDescription("“{$other->title}” is already on the site. It gets a link to this piece, and nothing else in it changes.")
            ->modalSubmitActionLabel('Add the link')
            ->visible(fn (): bool => auth()->user()?->can('update', $other) ?? false)
            ->action(function () use ($other, $record): void {
                OwnLinks::leadFrom($other->fresh(), $record);

                Notification::make()->success()->title('Linked')->body("“{$other->title}” now leads here.")->send();
            }))->all();
    }

    /** @return array<Action> */
    private static function links(callable $get, ?Model $record): array
    {
        $pages = OwnLinks::for(
            (string) $get('title'),
            (string) $get('focus_keyword'),
            (string) $get('content'),
            $get('game_id') ? (int) $get('game_id') : null,
            $record,
        );

        $find = Action::make('find-page')
            ->label('Find another page')
            ->icon('heroicon-m-magnifying-glass')
            ->color('gray')
            ->modalHeading('Link to a page of ours')
            ->modalSubmitActionLabel('Add the link')
            ->modalWidth('lg')
            ->schema([
                Select::make('page')
                    ->label('Page')
                    ->placeholder('A game, a story, a review or a guide')
                    ->searchable()
                    ->getSearchResultsUsing(fn (string $search): array => array_map(fn (array $page): string => $page['title'].' · '.$page['kind'], OwnLinks::search($search, $record)))
                    ->getOptionLabelUsing(fn (?string $value): ?string => OwnLinks::page($value)['title'] ?? null)
                    ->required(),
            ])
            ->action(function (array $data, $get, $set): void {
                if ($page = OwnLinks::page($data['page'])) {
                    $set('content', OwnLinks::place((string) $get('content'), $page['title'], $page['url'], $page['mention']));
                }
            });

        return [...array_values(array_map(fn (array $page, string $id): Action => Action::make('link-'.$id)
            ->label(new HtmlString('<span class="tp-links__page">'.e($page['title']).'<small>'.e($page['kind']).'</small></span>'))
            ->icon('heroicon-m-plus')
            ->color('gray')
            ->tooltip($page['mention'] ? 'Links the first mention in the text' : 'Adds a "Read more" line under the text')
            ->action(fn ($get, $set) => $set('content', OwnLinks::place((string) $get('content'), $page['title'], $page['url'], $page['mention']))),
            $pages, array_keys($pages))), $find];
    }

    public static function tone(int $score): string
    {
        return match (true) {
            $score >= 80 => 'good',
            $score >= 55 => 'warn',
            default => 'bad',
        };
    }

    /**
     * What is wrong gets a line each, worst first; what is right is folded away.
     *
     * @param  array{score: int, started: bool, checks: array<int, array{id: string, tone: string, label: string, hint: string|null}>}  $result
     */
    private static function readout(array $result): HtmlString
    {
        if (! $result['started']) {
            return new HtmlString('<div class="tp-seo"><p class="tp-seo__verdict">The checks start with the headline.</p></div>');
        }

        $open = collect($result['checks'])->where('tone', '!=', 'good')->sortBy(fn (array $check): int => $check['tone'] === 'bad' ? 0 : 1);
        $passed = collect($result['checks'])->where('tone', 'good');
        $line = fn (array $check): string => '<li class="tp-seo__item"><span class="tp-seo__dot tp-tone-'.$check['tone'].'"></span><span class="tp-seo__text">'.e($check['label'])
            .($check['hint'] === null ? '' : '<span class="tp-seo__hint">'.e($check['hint']).'</span>').'</span></li>';

        return new HtmlString('<div class="tp-seo">'
            .'<div class="tp-seo__head"><strong class="tp-seo__score tp-tone-'.static::tone($result['score']).'">'.$result['score'].'</strong><span class="tp-seo__of">out of 100</span></div>'
            .'<span class="tp-seo__track"><span class="tp-tone-'.static::tone($result['score']).'" style="width: '.max(2, $result['score']).'%"></span></span>'
            .($open->isEmpty() ? '<p class="tp-seo__verdict">Everything is in order.</p>' : '<ul class="tp-seo__list">'.$open->map($line)->implode('').'</ul>')
            .($passed->isEmpty() ? '' : '<details class="tp-seo__passed"><summary>'.$passed->count().' in order</summary><ul class="tp-seo__list">'.$passed->map($line)->implode('').'</ul></details>')
            .'</div>');
    }
}
