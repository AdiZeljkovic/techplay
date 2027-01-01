<?php

namespace App\Filament\Widgets;

use App\Filament\Components\ArticleTable;
use App\Filament\Components\Desk;
use App\Filament\Components\Readers;
use App\Models\Article;
use Filament\Actions\Action;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Widgets\TableWidget as BaseWidget;
use Illuminate\Database\Eloquent\Builder;

/**
 * The last ten things published, and how they are doing.
 *
 * Every other widget on this dashboard is a number. This one exists because
 * after "how many" the next question is always "which" — and an editor opening
 * the panel in the morning wants to see the pieces that went out, not a count
 * of them.
 *
 * Readers are the only measure of performance here and they are honest about
 * being crude: a piece published an hour ago will always be below one published
 * last week, which is why the date sits next to the number rather than the
 * number standing alone.
 */
class RecentContent extends BaseWidget
{
    protected static ?int $sort = 5;

    /** @var array<string, int>|null */
    private ?array $readers = null;

    protected int|string|array $columnSpan = 'full';

    public function table(Table $table): Table
    {
        return $table
            ->heading('Recently published')
            ->query(
                Article::query()
                    ->where('status', 'published')
                    ->where('published_at', '<=', now())
                    // Filament does not eager load relationship columns by
                    // itself, and this table draws two of them.
                    ->with(['author', 'category'])
                    ->latest('published_at')
                    ->limit(10)
            )
            ->paginated(false)
            ->columns([
                ImageColumn::make('featured_image_url')
                    ->label('')
                    ->imageHeight(54)
                    ->imageWidth(96)
                    ->extraImgAttributes(['class' => 'tp-thumb', 'loading' => 'lazy']),

                TextColumn::make('title')
                    ->label('Article')
                    ->weight('medium')
                    ->wrap()
                    ->lineClamp(2)
                    ->description(fn (Article $record) => ArticleTable::meta($record)),

                TextColumn::make('readers')
                    ->label('Readers')
                    ->state(fn (Article $record) => $this->readers()[Readers::path($record)] ?? 0)
                    ->numeric()
                    ->tooltip('People, robots left out. Somebody who comes back another day counts again.')
                    ->alignEnd(),

                TextColumn::make('published_at')
                    ->label('Published')
                    ->since()
                    ->tooltip(fn (Article $record) => $record->published_at?->format('j M Y, H:i'))
                    ->alignEnd(),
            ])
            ->recordUrl(fn (Article $record) => Desk::editUrl($record))
            ->recordActions([
                Action::make('open')
                    ->label('View on site')
                    ->tooltip('Open on techplay.gg')
                    ->icon('heroicon-m-arrow-top-right-on-square')
                    ->color('gray')
                    ->iconButton()
                    ->url(fn (Article $record) => Desk::siteUrl($record), shouldOpenInNewTab: true),
            ])
            ->emptyStateHeading('Nothing published yet')
            ->emptyStateIcon('heroicon-o-document-text');
    }

    /** One question for the whole table, not one per row. */
    private function readers(): array
    {
        return $this->readers ??= Readers::of($this->getTableRecords());
    }

    /**
     * Not everybody who can open the panel should read what everybody wrote —
     * but this is published content, which is public by definition. The one
     * thing it does not show is anything unpublished.
     */
    public static function canView(): bool
    {
        return true;
    }

    protected function getTableQuery(): ?Builder
    {
        return null;
    }
}
