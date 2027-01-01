<?php

namespace App\Filament\Resources;

use App\Filament\Components\ArticleEditorFields;
use App\Filament\Components\ArticleTable;
use App\Filament\Components\MediaPickerFields;
use App\Filament\Components\PublishFields;
use App\Filament\Components\SeoFields;
use App\Filament\Resources\GuideResource\Pages;
use App\Models\Guide;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\RichEditor;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class GuideResource extends Resource
{
    /**
     * Findable from the top bar.
     *
     * The search box was wired to four resources, none of them the ones
     * anybody looks for. A hit is titled by `$recordTitleAttribute` and
     * matched against the columns below.
     */
    protected static ?string $recordTitleAttribute = 'title';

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
        return ['title', 'slug'];
    }

    /** @return array<string, string|null> */
    public static function getGlobalSearchResultDetails(Model $record): array
    {
        return array_filter(['Difficulty' => $record->difficulty, 'Status' => $record->status]);
    }

    protected static ?string $model = Guide::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-book-open';

    protected static ?string $slug = 'guides';

    /**
     * Eager load what the table shows.
     *
     * Filament does not do this by itself — its table code never reads a
     * column's relationship name for loading, only for grouping. Measured on
     * production: without this, ten rows cost one to two extra queries each, so
     * a full page of twenty-five ran about fifty queries to draw one column.
     */
    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->with(['author']);
    }

    public static function getNavigationGroup(): ?string
    {
        return 'Content Studio';
    }

    protected static ?int $navigationSort = 40;

    public static function getNavigationLabel(): string
    {
        return 'Guides';
    }

    public static function getModelLabel(): string
    {
        return 'guide';
    }

    public static function form(Schema $schema): Schema
    {
        return $schema
            ->columns(['default' => 1, 'lg' => 3]) // Explicit Grid Definition
            ->components([
                // ═══════════════════════════════════════════════════════════
                // LEFT COLUMN - MAIN CONTENT AREA (2/3 width)
                // ═══════════════════════════════════════════════════════════
                Group::make()
                    ->schema(array_merge(ArticleEditorFields::make('techplay.gg/guides/', 'guide', 'guides/content'), [
                        // STEPS SECTION - Collapsible
                        Section::make('The steps')
                            ->collapsed(false) // Uncollapsed to ensure validation visibility
                            ->collapsible()
                            ->schema([
                                Repeater::make('steps')
                                    ->hiddenLabel()
                                    ->schema([
                                        TextInput::make('title')
                                            ->label('What to do')
                                            ->placeholder('Open the map and head north')
                                            ->required(),
                                        RichEditor::make('description')
                                            ->label('How')
                                            ->toolbarButtons(['bold', 'italic', 'link', 'bulletList']),
                                        FileUpload::make('image')
                                            ->label('Picture')
                                            ->image()
                                            ->directory('guides/steps')
                                            ->disk('public'),
                                    ])
                                    ->itemLabel(fn (array $state): ?string => $state['title'] ?? null)
                                    ->collapsible()
                                    ->cloneable()
                                    ->defaultItems(0)
                                    ->addActionLabel('Add a step'),
                            ]),

                        SeoFields::section('guides', 'seo_title', 'seo_description'),
                    ]))
                    ->columnSpan(['default' => 1, 'lg' => 2]),

                // ═══════════════════════════════════════════════════════════
                // RIGHT COLUMN - THE COVER AND PUBLISHING (1/3 width)
                // ═══════════════════════════════════════════════════════════
                Group::make()
                    ->schema([
                        MediaPickerFields::make('featured_image_url', null, 'guides', withVideo: false),

                        PublishFields::make(
                            null,
                            withGameLink: true,
                            withHeroToggle: false,
                            extra: [PublishFields::difficulty()],
                            // Guides are their own model on their own
                            // table; the scheduler only walks Article.
                            withScheduling: false,
                            // And `guides` has no `tags` column, so
                            // every tag typed here used to vanish on save.
                            withTags: false,
                        ),
                    ])
                    ->columnSpan(['default' => 1, 'lg' => 1]), // Explicit Span
            ]);
    }

    public static function table(Table $table): Table
    {
        return ArticleTable::configure(
            $table,
            sitePath: 'guides',
            // Guides have no category — they file by difficulty, which rides on
            // the byline under the headline like a section does everywhere else.
            categoryType: null,
            extraFilters: [
                SelectFilter::make('difficulty')
                    ->options([
                        'beginner' => 'Beginner',
                        'intermediate' => 'Intermediate',
                        'advanced' => 'Advanced',
                    ]),
            ],
        );
    }

    public static function getRelations(): array
    {
        return [
            //
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListGuides::route('/'),
            'create' => Pages\CreateGuide::route('/create'),
            'edit' => Pages\EditGuide::route('/{record}/edit'),
        ];
    }
}
