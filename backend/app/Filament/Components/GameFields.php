<?php

namespace App\Filament\Components;

use App\Filament\Resources\GameResource;
use App\Models\Article;
use App\Models\Game;
use App\Models\Guide;
use App\Support\Shot;
use Filament\Forms\Components\CheckboxList;
use Filament\Forms\Components\DatePicker;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Components\Section;
use Illuminate\Support\Collection;
use Illuminate\Support\HtmlString;
use Illuminate\Support\Str;

/**
 * One game as a form, and the way from the record to the form and back.
 *
 * The record does not fit a form as it is. Its pictures are kept in three
 * shapes by the three importers that wrote them, and its critic scores carry
 * more than the two numbers shown here. So nothing is written that was not
 * changed on the screen: a save that only corrects a date leaves the rest of
 * the record exactly as it was.
 */
class GameFields
{
    /** What a store's next visit would write over, unless it is told not to. */
    private const FROM_STORES = [
        'name' => 'Name',
        'description' => 'Description',
        'released' => 'Release date',
        'cover_url' => 'Cover',
        'screenshots' => 'Pictures',
        'videos' => 'Trailers',
        'developers' => 'Developers',
        'publishers' => 'Publishers',
        'genres' => 'Genres',
        'platforms' => 'Platforms',
    ];

    private const GENRES = [
        'Action', 'Adventure', 'Arcade', 'Casual', 'Fighting', 'Indie', 'Platform', 'Point-and-click',
        'Puzzle', 'Racing', 'Role-playing (RPG)', 'Shooter', 'Simulator', 'Sport', 'Strategy', 'Visual Novel',
    ];

    /** @return array<int, Group> */
    public static function make(): array
    {
        return [
            Group::make()
                ->schema([static::story(), static::pictures(), static::trailers()])
                ->columnSpan(['default' => 1, 'lg' => 2]),

            Group::make()
                ->schema([
                    static::cover(),
                    static::release(),
                    static::makers(),
                    static::writtenHere(),
                    static::scores(),
                    static::kept(),
                ])
                ->columnSpan(['default' => 1, 'lg' => 1]),
        ];
    }

    private static function story(): Section
    {
        return Section::make()
            ->extraAttributes(['class' => 'tp-story'])
            ->schema([
                TextInput::make('name')
                    ->label('Name')
                    ->required()
                    ->maxLength(500)
                    ->extraInputAttributes(['class' => 'tp-headline'])
                    ->live(onBlur: true)
                    // Only while the game is new: once it has a page, a better
                    // spelling of the name must not move the page.
                    ->afterStateUpdated(fn (?string $state, $set, string $operation) => $operation === 'create'
                        ? $set('slug', Str::slug((string) $state))
                        : null),

                TextInput::make('slug')
                    ->label('Address')
                    ->prefix('techplay.gg/games/')
                    ->extraInputAttributes(['class' => 'tp-permalink'])
                    ->required()
                    ->unique(ignoreRecord: true)
                    ->disabledOn('edit')
                    ->helperText(fn (string $operation): ?string => $operation === 'edit'
                        ? 'Fixed, so that links to the page and its place on Google stay good.'
                        : null),

                Textarea::make('description')
                    ->label('Description')
                    ->placeholder('What the game is, in two or three short paragraphs.')
                    ->rows(6)
                    ->autosize()
                    ->helperText('Google is offered the page only if this is longer than 50 characters.'),
            ]);
    }

    private static function pictures(): Section
    {
        return Section::make('Pictures')
            ->description('In the order they are shown. The game page uses the first twelve.')
            ->schema([
                Repeater::make('screenshots')
                    ->hiddenLabel()
                    ->schema([
                        Placeholder::make('look')
                            ->hiddenLabel()
                            ->content(fn ($get): HtmlString => static::picture($get('url'), 'tp-media-preview', 'The picture shows here.')),
                        TextInput::make('url')
                            ->hiddenLabel()
                            ->placeholder('https://')
                            ->url()
                            ->required()
                            ->validationAttribute('picture address')
                            ->live(onBlur: true),
                    ])
                    ->grid(['default' => 1, 'sm' => 2, 'xl' => 3])
                    ->defaultItems(0)
                    ->reorderable()
                    ->addActionLabel('Add a picture')
                    ->extraAttributes(['class' => 'tp-gamepics']),
            ]);
    }

    private static function trailers(): Section
    {
        return Section::make('Trailers')
            ->description('The game page plays YouTube trailers from the first three. The others come from stores.')
            ->schema([
                Repeater::make('videos')
                    ->hiddenLabel()
                    ->simple(
                        TextInput::make('url')
                            ->placeholder('https://www.youtube.com/watch?v=')
                            ->url()
                            ->required()
                            ->validationAttribute('trailer address'),
                    )
                    ->defaultItems(0)
                    ->reorderable()
                    ->addActionLabel('Add a trailer'),
            ]);
    }

    private static function cover(): Section
    {
        return Section::make('Cover')
            ->schema([
                Placeholder::make('cover_look')
                    ->hiddenLabel()
                    ->content(fn ($get): HtmlString => static::picture($get('cover_url'), 'tp-gamecover', 'No cover yet.')),
                TextInput::make('cover_url')
                    ->label('Picture address')
                    ->placeholder('https://')
                    ->url()
                    ->live(onBlur: true)
                    ->helperText('For a picture of ours, press "Copy address" on it in the Media library.'),
            ]);
    }

    private static function release(): Section
    {
        return Section::make('Release')
            ->schema([
                Grid::make(['default' => 2])->schema([
                    DatePicker::make('released')
                        ->label('Date')
                        ->native(false)
                        ->displayFormat('j M Y')
                        ->live()
                        // Somebody who types a day knows the day.
                        ->afterStateUpdated(fn ($set) => $set('release_precision', 'day')),

                    Select::make('release_precision')
                        ->label('What is known')
                        ->options(['day' => 'The day', 'month' => 'The month', 'quarter' => 'The quarter', 'year' => 'Only the year'])
                        ->default('day')
                        ->selectablePlaceholder(false)
                        ->native(false),
                ]),

                TagsInput::make('platforms')
                    ->suggestions(GameResource::PLATFORMS)
                    ->placeholder('Add a platform'),

                TextInput::make('website')
                    ->label('Official site')
                    ->placeholder('https://')
                    ->url(),
            ]);
    }

    private static function makers(): Section
    {
        return Section::make('About the game')
            ->schema([
                TagsInput::make('developers')->placeholder('Add a developer'),
                TagsInput::make('publishers')->placeholder('Add a publisher'),
                TagsInput::make('genres')->suggestions(self::GENRES)->placeholder('Add a genre'),
                TagsInput::make('tags')->placeholder('Add a tag'),
            ]);
    }

    /** Our own pieces about the game, which is what somebody here came for. */
    private static function writtenHere(): Section
    {
        return Section::make('What we wrote about it')
            ->schema([
                Placeholder::make('written')
                    ->hiddenLabel()
                    ->content(fn (?Game $record): HtmlString => new HtmlString(
                        '<div class="tp-uses">'.static::pieces($record)->map(function ($piece): string {
                            $url = Desk::editUrl($piece) ?? Desk::siteUrl($piece);
                            $title = e($piece->title);

                            return $url ? '<a href="'.e($url).'">'.$title.'</a>' : '<span>'.$title.'</span>';
                        })->implode('').'</div>',
                    )),
            ])
            ->visible(fn (?Game $record): bool => static::pieces($record)->isNotEmpty());
    }

    private static function scores(): Section
    {
        $critic = fn (string $key, string $name, string $host): Grid => Grid::make(['default' => 3])->schema([
            TextInput::make("critic_scores.{$key}.score")
                ->label($name)
                ->numeric()->minValue(0)->maxValue(100)
                ->placeholder('0–100'),
            TextInput::make("critic_scores.{$key}.url")
                ->label('Address')
                ->url()
                ->placeholder("https://{$host}/game/")
                ->columnSpan(2),
        ]);

        return Section::make('Scores')
            ->description('Scores from elsewhere. Ours comes from the review, and members give their own.')
            ->collapsed()
            ->schema([
                TextInput::make('rating')
                    ->label('Players elsewhere, out of 10')
                    ->numeric()
                    ->minValue(0)
                    ->maxValue(10)
                    ->step(0.01),
                $critic('opencritic', 'OpenCritic', 'opencritic.com'),
                $critic('metacritic', 'Metacritic', 'www.metacritic.com'),
            ]);
    }

    /** The corrections made here, and the way to take one back. */
    private static function kept(): Section
    {
        return Section::make('Corrected by us')
            ->description('The stores no longer change these. Untick one to let them.')
            ->schema([
                CheckboxList::make('locked_fields')
                    ->hiddenLabel()
                    ->options(fn (?Game $record): array => array_intersect_key(
                        self::FROM_STORES,
                        array_flip((array) $record?->locked_fields),
                    )),
            ])
            ->visible(fn (?Game $record): bool => filled($record?->locked_fields));
    }

    private static function picture(mixed $url, string $class, string $none): HtmlString
    {
        return new HtmlString(filled($url)
            ? '<div class="'.$class.'"><img src="'.e(Shot::cut((string) $url, 640)).'" alt="" loading="lazy" referrerpolicy="no-referrer"></div>'
            : '<div class="tp-media-empty">'.$none.'</div>');
    }

    /** @return Collection<int, Article|Guide> */
    private static function pieces(?Game $game): Collection
    {
        if (! $game?->exists) {
            return collect();
        }

        return Article::query()->select(['id', 'title', 'slug', 'status', 'category_id', 'published_at'])
            ->with('category:id,type')->where('game_id', $game->id)->latest('published_at')->limit(8)->get()->toBase()
            ->concat(Guide::query()->select(['id', 'title', 'slug', 'status'])->where('game_id', $game->id)->limit(8)->get());
    }

    // ── from the record to the form ──────────────────────────────────────────

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function toForm(array $data): array
    {
        $data['screenshots'] = array_map(
            fn (string $url): array => ['url' => $url],
            static::addresses($data['screenshots'] ?? null),
        );
        $data['videos'] = static::addresses($data['videos'] ?? null);

        return $data;
    }

    /**
     * What to write: the fields somebody changed, in the shape they are kept in.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function toRecord(array $data, ?Game $game = null): array
    {
        $data['screenshots'] = static::keepShape(
            array_values(array_filter(array_column((array) ($data['screenshots'] ?? []), 'url'))),
            $game?->screenshots,
        );
        $data['videos'] = static::keepShape(array_values(array_filter((array) ($data['videos'] ?? []))), $game?->videos);
        $data['critic_scores'] = static::critics((array) ($data['critic_scores'] ?? []), $game?->critic_scores);

        foreach ($data as $field => $value) {
            $data[$field] = is_string($value) && trim($value) === '' ? null : $value;

            // Nothing before and nothing now: null, [] and "" are kept as they
            // were. Nor is a list written again only to be spelled another way.
            if ($game && ((blank($data[$field]) && blank($game->getAttribute($field)))
                || (is_array($data[$field]) && $data[$field] === $game->getAttribute($field)))) {
                unset($data[$field]);
            }
        }

        if ($game) {
            $changed = array_keys((clone $game)->fill($data)->getDirty());
            $locked = array_key_exists('locked_fields', $data) ? (array) $data['locked_fields'] : (array) $game->locked_fields;
            $locked = array_values(array_unique([...$locked, ...array_intersect(array_keys(self::FROM_STORES), $changed)]));

            if ($locked !== array_values((array) $game->locked_fields)) {
                $data['locked_fields'] = $locked ?: null;
            }
        }

        return $data;
    }

    /**
     * The addresses in a list of pictures, whichever importer wrote it: plain
     * strings, or objects with a size and a thumbnail, or those objects under
     * one more key.
     *
     * @return list<string>
     */
    public static function addresses(mixed $kept): array
    {
        $list = is_array($kept) ? ($kept['screenshots'] ?? $kept['results'] ?? $kept) : [];

        return array_values(array_filter(array_map(
            fn (mixed $item): ?string => is_string($item) ? $item : ($item['image'] ?? null),
            array_is_list($list) ? $list : [],
        )));
    }

    /** A picture that was there before keeps its size and thumbnail. */
    private static function keepShape(array $urls, mixed $before): ?array
    {
        if ($urls === static::addresses($before)) {
            return is_array($before) ? $before : null;
        }

        $list = is_array($before) ? ($before['screenshots'] ?? $before['results'] ?? $before) : [];
        $known = [];

        foreach (array_is_list($list) ? $list : [] as $item) {
            if (is_array($item) && isset($item['image'])) {
                $known[$item['image']] = $item;
            }
        }

        return array_map(fn (string $url): array|string => $known[$url] ?? $url, $urls);
    }

    /**
     * The scores on the screen over what is kept beside them. An entry without
     * a score is not nothing: it says the game was looked up and not found.
     */
    private static function critics(array $typed, ?array $before): ?array
    {
        $kept = $before ?? [];

        foreach (['opencritic', 'metacritic'] as $critic) {
            $score = $typed[$critic]['score'] ?? null;
            $had = $kept[$critic]['score'] ?? null;

            if (blank($score)) {
                if (filled($had)) {
                    unset($kept[$critic]);
                }

                continue;
            }

            $score = (int) $score;
            $url = $typed[$critic]['url'] ?? null;

            if ($score === (int) $had && filled($had) && $url === ($kept[$critic]['url'] ?? null)) {
                continue;
            }

            $kept[$critic] = [...($kept[$critic] ?? []), 'score' => $score, 'url' => $url];
            unset($kept[$critic]['miss']);

            if ($critic === 'opencritic') {
                // Their own words for their own bands; the review page prints it.
                $kept[$critic]['tier'] = match (true) {
                    $score >= 84 => 'Mighty',
                    $score >= 75 => 'Strong',
                    $score >= 65 => 'Fair',
                    default => 'Weak',
                };
            }
        }

        return $kept ?: (blank($before) ? $before : null);
    }
}
