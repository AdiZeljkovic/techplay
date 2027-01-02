<?php

namespace App\Filament\Resources;

use App\Filament\Components\PageSearch;
use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\CategoryResource\Pages;
use App\Models\Category;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Schema;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\HtmlString;
use Illuminate\Support\Str;

class CategoryResource extends Resource
{
    /**
     * Findable from the top bar.
     *
     * The search box was wired to four resources, none of them the ones
     * anybody looks for. A hit is titled by `$recordTitleAttribute` and
     * matched against the columns below.
     */
    protected static ?string $recordTitleAttribute = 'name';

    /**
     * Five hits, not fifty.
     *
     * Filament's default is 50 per resource, and with 332,455 games in the
     * catalogue any common word floods the panel: searching "adi" returned
     * fifty games and buried the two users it was actually looking for. The
     * point of a global search is to show a spread across types and let you
     * pick a lane — for more of one kind, that resource's own list is one
     * click away and has filters.
     */
    protected static int $globalSearchResultsLimit = 5;

    /** @return list<string> */
    public static function getGloballySearchableAttributes(): array
    {
        return ['name', 'slug'];
    }

    /** @return array<string, string|null> */
    public static function getGlobalSearchResultDetails(Model $record): array
    {
        return array_filter(['Type' => $record->type]);
    }

    protected static ?string $model = Category::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-tag';

    protected static ?string $navigationLabel = 'Categories';

    public static function getNavigationGroup(): ?string
    {
        return 'System';
    }

    protected static ?int $navigationSort = 10;

    private const SECTIONS = ['news' => 'News', 'reviews' => 'Reviews', 'tech' => 'Hardware'];

    public static function form(Schema $schema): Schema
    {
        // The stored name starts with its section: `news-gaming` is what
        // /news/gaming asks for, and a plain `gaming` would be found by nobody.
        $slug = fn (Get $get, Set $set, string $operation) => $operation === 'create'
            ? $set('slug', trim($get('type').'-'.Str::slug((string) $get('name')), '-'))
            : null;

        return Split::of($schema, [
            Section::make()
                ->extraAttributes(['class' => 'tp-story'])
                ->schema([
                    TextInput::make('name')
                        ->required()
                        ->maxLength(255)
                        ->extraInputAttributes(['class' => 'tp-headline'])
                        ->live(onBlur: true)
                        ->afterStateUpdated($slug),
                    Textarea::make('description')
                        ->placeholder('What belongs here. For us, it is not shown on the site.')
                        ->rows(2)
                        ->autosize(),
                ]),

            /*
             * One SEO record per page, edited from either side.
             *
             * A category page takes its title, description, canonical and
             * no-index switch from the `page_seo` row for its path, so these
             * boxes read and write that row: see EditCategory and
             * CreateCategory. Page SEO opens the same one.
             */
            Section::make('On Google')
                ->description('The same wording is under Page SEO.')
                ->schema([
                    ...PageSearch::fields('page_seo_title', 'page_seo_description'),
                    Toggle::make('page_seo_noindex')
                        ->label('Keep it off Google')
                        ->helperText('Readers still see the page.'),
                    TextInput::make('page_seo_canonical')
                        ->label('The real page is somewhere else')
                        ->placeholder('Empty: this page is the real one')
                        ->url()
                        ->maxLength(500)
                        ->helperText('Only if the same list stands at another address. Google then shows that one.'),
                ]),
        ], [
            Section::make('Where it is')
                ->schema([
                    Select::make('type')
                        ->label('Section')
                        ->options(self::SECTIONS)
                        ->native(false)
                        ->selectablePlaceholder(false)
                        ->required()
                        ->disabledOn('edit')
                        ->live()
                        ->afterStateUpdated($slug),
                    TextInput::make('slug')
                        ->label('Kept as')
                        ->required()
                        ->maxLength(255)
                        ->unique(ignoreRecord: true)
                        ->disabledOn('edit')
                        ->helperText(fn (string $operation): string => $operation === 'edit'
                            ? 'Fixed, because its page is found by it.'
                            : 'Written by itself. It starts with the section.'),
                    Placeholder::make('facts')
                        ->hiddenLabel()
                        ->visibleOn('edit')
                        ->content(fn (Category $record): HtmlString => Words::facts([
                            'Page' => $record->seoPagePath()
                                ? Words::link(config('app.frontend_url').$record->seoPagePath(), $record->seoPagePath(), out: true)
                                : 'None on the site',
                            'Articles' => number_format($record->articles()->count()),
                        ])),
                    Placeholder::make('new')
                        ->hiddenLabel()
                        ->visibleOn('create')
                        ->content('Articles can be put in it at once. Its own page on the site has to be added in the code first.'),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('slug')
            ->paginated(false)
            ->columns([
                TextColumn::make('name')
                    ->label('Category')
                    ->weight(FontWeight::Medium)
                    ->grow()
                    ->searchable()
                    ->description(fn (Category $record): ?string => $record->seoPagePath()),
                TextColumn::make('type')
                    ->label('Section')
                    ->badge()
                    ->color('gray')
                    ->visibleFrom('md')
                    ->formatStateUsing(fn (?string $state): string => self::SECTIONS[$state] ?? Words::from($state)),
                TextColumn::make('articles_count')
                    ->counts('articles')
                    ->label('Articles')
                    ->numeric()
                    ->alignment(Alignment::End),
            ])
            ->filters([
                SelectFilter::make('type')->label('Section')->options(self::SECTIONS),
            ])
            ->recordActions([EditAction::make()]);
    }

    public static function getRelations(): array
    {
        return [];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListCategories::route('/'),
            'create' => Pages\CreateCategory::route('/create'),
            'edit' => Pages\EditCategory::route('/{record}/edit'),
        ];
    }
}
