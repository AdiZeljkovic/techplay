<?php

namespace App\Filament\Components;

use App\Models\Game;
use App\Services\CacheService;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * What publishing needs, written once instead of four times.
 *
 * News, Reviews, Guides and Tech each carried their own copy — 46 to 59 lines
 * apiece, and a diff of any two showed the differences were a category type,
 * the noun in three helper texts, and an import style.
 *
 * ── What the drift cost ──────────────────────────────────────────────────
 *
 * Only the News copy offered **Scheduled** as a status. Reviews and Tech did
 * not, so neither could be scheduled — while `articles:publish-scheduled` has
 * been running every minute the whole time, and both screens still showed a
 * "Publish Date" field that therefore did nothing but sit there.
 *
 * That is the argument for extraction in one sentence: the bug was not that
 * four files were long, it was that some of them were quietly a version behind.
 *
 * ── And the trap that nearly replaced it ─────────────────────────────────
 *
 * The first version of this class handed "Scheduled" to all four callers,
 * which would have been a worse bug than the one it fixed. Guides are **not
 * articles**: `GuideResource` is backed by its own `Guide` model on its own
 * table, and the scheduler queries `Article`. A scheduled guide would have sat
 * at that status forever, with the screen implying it was on its way.
 *
 * Hence `$withScheduling`. A control is only offered where something is
 * listening for it.
 */
class PublishFields
{
    /**
     * @param  string  $categoryType  value of `categories.type` to filter by; null hides the picker entirely
     * @param  bool  $withGameLink  whether the record can point at a game in the catalogue
     * @param  bool  $withHeroToggle  whether it can be pinned to the homepage hero
     * @param  array  $extra  fields only this type has, placed where the category picker would sit — Guides file by difficulty instead of category
     * @param  bool  $withTags  offer the tag box. `guides` has no `tags` column, so on that screen every tag typed here was discarded on save without a word.
     * @param  bool  $withScheduling  offer "Scheduled" as a status. Only true where something actually publishes it: `articles:publish-scheduled` queries `Article`, and Guides are their own model on their own table, so a scheduled guide would sit at that status forever. Offering a switch that is not wired to anything is worse than not offering it.
     */
    public static function make(
        ?string $categoryType = null,
        bool $withGameLink = false,
        bool $withHeroToggle = true,
        array $extra = [],
        bool $withScheduling = true,
        bool $withTags = true,
    ): Section {
        return Section::make('Publish')
            ->schema(array_values(array_filter(array_merge([
                Select::make('status')
                    ->label('Status')
                    ->options(array_filter([
                        'draft' => 'Draft',
                        'ready_for_review' => 'Pending review',
                        'scheduled' => $withScheduling ? 'Scheduled' : null,
                        'published' => 'Published',
                    ]))
                    ->default('draft')
                    ->required()
                    ->selectablePlaceholder(false)
                    ->native(false)
                    // The buttons under the article say what this state makes them do.
                    ->live(),

                DateTimePicker::make('published_at')
                    ->label('Publish date')
                    ->native(false)
                    ->seconds(false)
                    ->displayFormat('j M Y, H:i')
                    ->default(now())
                    ->live()
                    ->helperText(fn (?Model $record): ?string => $record?->getOriginal('status') === 'published' ? null : ($withScheduling
                        ? 'Leave it to publish now. Pick a later time to schedule.'
                        : 'Leave it to publish now.')),

                $categoryType === null ? null : Select::make('category_id')
                    ->label('Category')
                    // Only leaf categories: a parent is a section, not somewhere
                    // an article is filed.
                    ->relationship('category', 'name', fn (Builder $query) => $query
                        ->where('type', $categoryType)
                        ->whereNotNull('parent_id'))
                    ->searchable()
                    ->preload()
                    ->required()
                    ->native(false),
            ], $extra, [
                ! $withTags ? null : TagsInput::make('tags')
                    ->label('Tags')
                    ->placeholder('Type a tag and press Enter'),

                ! $withHeroToggle ? null : Toggle::make('is_featured_in_hero')
                    ->label('On the homepage')
                    ->helperText('Among the five at the top, newest first.'),

                ! $withGameLink ? null : Select::make('game_id')
                    ->label('Linked game')
                    ->placeholder('Search the games database...')
                    ->searchable()
                    // 187k rows: search on demand rather than loading options.
                    ->getSearchResultsUsing(fn (string $search) => Game::query()
                        ->where('name', 'ilike', "%{$search}%")
                        ->orderByDesc('rating')
                        ->limit(20)
                        ->pluck('name', 'id')
                        ->toArray())
                    ->getOptionLabelUsing(fn ($value) => Game::find($value)?->name)
                    ->helperText('Found from the headline when you save, unless you pick one.'),

                Select::make('author_id')
                    ->label('Author')
                    /*
                     * And whoever wrote this one. Somebody who has left the
                     * newsroom stood here as a bare number, and the piece could
                     * not be saved at all: the number was not in the list.
                     */
                    ->options(fn (?Model $record): array => CacheService::getAuthors()
                        + ($record?->author ? [$record->author_id => $record->author->display_name ?: $record->author->username] : []))
                    ->searchable()
                    ->default(fn () => auth()->id())
                    ->selectablePlaceholder(false)
                    ->required()
                    ->native(false),
            ]))));
    }

    /**
     * The three levels a guide can be written at.
     *
     * Guides file by difficulty rather than by category, so this is the one
     * field that arrives through `$extra` rather than living in the tab.
     */
    public static function difficulty(): Select
    {
        return Select::make('difficulty')
            ->label('Difficulty')
            ->options([
                'beginner' => 'Beginner',
                'intermediate' => 'Intermediate',
                'advanced' => 'Advanced',
            ])
            ->required()
            ->selectablePlaceholder(false)
            ->native(false);
    }
}
