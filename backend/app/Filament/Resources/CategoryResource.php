<?php

namespace App\Filament\Resources;

use App\Filament\Resources\CategoryResource\Pages;
use App\Models\Category;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Schema;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;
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

    public static function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Tabs::make('Tabs')
                    ->tabs([
                        Tab::make('Content')
                            ->icon('heroicon-o-document-text')
                            ->schema([
                                Forms\Components\TextInput::make('name')
                                    ->required()
                                    ->maxLength(255)
                                    ->live(onBlur: true)
                                    // `Set`, not `Closure`: Filament hands this
                                    // an object, so the typed parameter threw a
                                    // TypeError the moment the field lost focus
                                    // and the slug never filled itself in.
                                    ->afterStateUpdated(function (Set $set, ?string $state) {
                                        $set('slug', Str::slug($state));
                                    }),
                                Forms\Components\TextInput::make('slug')
                                    ->required()
                                    ->maxLength(255)
                                    ->unique(ignoreRecord: true),
                                Forms\Components\Select::make('type')
                                    ->options([
                                        'news' => 'News',
                                        'reviews' => 'Reviews',
                                        'tech' => 'Tech/Hardware',
                                    ])
                                    ->required()
                                    ->live(),
                                Forms\Components\TextInput::make('icon')
                                    ->placeholder('heroicon-o-newspaper')
                                    ->maxLength(255),
                                Forms\Components\Textarea::make('description')
                                    ->rows(3),
                            ]),
                        /*
                         * One SEO record per page, edited from either side.
                         *
                         * These five fields used to write to `seo_title`,
                         * `seo_description`, `focus_keyword`, `canonical_url`
                         * and `is_noindex` on `categories` — five columns that
                         * nothing has ever read. A category page takes its
                         * title, description, canonical and no-index switch
                         * from the `page_seo` row for its path, the same table
                         * every other page uses, so everything typed here went
                         * nowhere. The copy that reached those columns shows
                         * it was never checked: a template run once across all
                         * 31 rows, leaving "News News & Updates" behind.
                         *
                         * Rather than move editors to another screen, the tab
                         * now reads and writes the `page_seo` row itself —
                         * see EditCategory / CreateCategory. Same storage as
                         * the Page SEO resource, so the two can never disagree.
                         */
                        Tab::make('SEO')
                            ->icon('heroicon-o-magnifying-glass')
                            ->schema([
                                Forms\Components\Placeholder::make('page_seo_path')
                                    ->label('Published at')
                                    ->content(fn ($record) => $record?->seoPagePath()
                                        ?? 'This category type has no public page, so it has no SEO record.')
                                    ->columnSpanFull(),
                                Forms\Components\TextInput::make('page_seo_title')
                                    ->label('SEO Title')
                                    ->maxLength(60)
                                    ->helperText('Optimalno 50–60 znakova')
                                    ->columnSpanFull(),
                                Forms\Components\Textarea::make('page_seo_description')
                                    ->label('Meta Description')
                                    ->maxLength(160)
                                    ->rows(3)
                                    ->helperText('Optimalno 120–160 znakova')
                                    ->columnSpanFull(),
                                Forms\Components\TextInput::make('page_seo_canonical')
                                    ->label('Canonical URL')
                                    ->url()
                                    ->maxLength(500)
                                    ->helperText('Prazno znači stranica pokazuje na samu sebe.'),
                                Forms\Components\Toggle::make('page_seo_noindex')
                                    ->label('NoIndex')
                                    ->helperText('Sakrij stranicu od pretraživača'),
                            ]),
                    ])->columnSpanFull(),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('name', 'asc')
            ->columns([
                Tables\Columns\TextColumn::make('name')
                    ->searchable()
                    ->sortable(),
                Tables\Columns\TextColumn::make('slug'),
                Tables\Columns\TextColumn::make('type')
                    ->badge()
                    ->color(fn (string $state): string => match ($state) {
                        'news' => 'info',
                        'reviews' => 'success',
                        'tech' => 'warning',
                        default => 'gray',
                    }),
                Tables\Columns\TextColumn::make('articles_count')
                    ->counts('articles')
                    ->label('Articles'),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('type')
                    ->options([
                        'news' => 'News',
                        'reviews' => 'Reviews',
                        'tech' => 'Tech/Hardware',
                    ]),
            ])
            ->actions([
                EditAction::make(),
                DeleteAction::make(),
            ])
            ->bulkActions([
                BulkActionGroup::make([
                    DeleteBulkAction::make(),
                ]),
            ]);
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
