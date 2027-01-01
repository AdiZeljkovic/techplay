<?php

namespace App\Filament\Resources;

use App\Filament\Components\Desk;
use App\Filament\Resources\MediaResource\Pages;
use App\Models\Media;
use Filament\Actions\Action;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\Layout\Stack;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\HtmlString;
use Illuminate\Support\Js;

/**
 * The library as pictures on a wall.
 *
 * It was a table with a stamp-sized picture per row, twelve to a page, for
 * 1,404 pictures. The question somebody brings here is "which one", and that is
 * answered by looking.
 */
class MediaResource extends Resource
{
    protected static ?string $model = Media::class;

    protected static ?string $recordTitleAttribute = 'title';

    public static function getNavigationGroup(): ?string
    {
        return 'Content Studio';
    }

    protected static ?int $navigationSort = 60;

    public static function getNavigationLabel(): string
    {
        return 'Media library';
    }

    public static function getNavigationIcon(): string
    {
        return 'heroicon-o-photo';
    }

    public static function getRecordTitle(?Model $record): string
    {
        return $record instanceof Media ? $record->display_name : 'Picture';
    }

    /** @return array<string, string> */
    public static function collections(): array
    {
        return [
            'default' => 'General',
            'articles' => 'Articles',
            'reviews' => 'Reviews',
            'guides' => 'Guides',
            'avatars' => 'Avatars',
            'banners' => 'Banners',
        ];
    }

    public static function form(Schema $schema): Schema
    {
        return $schema
            ->columns(['default' => 1, 'lg' => 3])
            ->components([
                Section::make()
                    ->columnSpan(['default' => 1, 'lg' => 2])
                    ->schema([
                        Placeholder::make('picture')
                            ->hiddenLabel()
                            ->content(fn (Media $record): HtmlString => new HtmlString(
                                '<div class="tp-media-full"><img src="'.e($record->url).'" alt=""></div>'
                                .'<p class="tp-sub">'.e(static::facts($record)).'</p>'
                            )),
                    ]),

                Section::make()
                    ->columnSpan(1)
                    ->schema([
                        TextInput::make('title')
                            ->label('Name')
                            ->placeholder(fn (Media $record): string => $record->display_name)
                            ->helperText('What the library search looks through.')
                            ->maxLength(255),

                        TextInput::make('alt_text')
                            ->label('Alt text')
                            ->placeholder('What is in the picture?')
                            ->helperText('Read aloud by screen readers, and read by Google. Used for the next piece that takes this picture.')
                            ->maxLength(255),

                        Select::make('collection')
                            ->options(static::collections())
                            ->selectablePlaceholder(false)
                            ->native(false),

                        Placeholder::make('used_in')
                            ->label('Used in')
                            ->content(fn (Media $record): HtmlString => static::uses($record)),
                    ]),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Stack::make([
                    ImageColumn::make('thumb_url')
                        ->imageWidth('100%')
                        ->imageHeight('auto')
                        ->extraImgAttributes(['class' => 'tp-wall', 'loading' => 'lazy']),

                    TextColumn::make('display_name')
                        ->weight('medium')
                        ->lineClamp(1)
                        ->tooltip(fn (Media $record): string => $record->display_name)
                        ->searchable(query: fn (Builder $query, string $search): Builder => $query->where(fn ($q) => $q
                            ->whereRaw('lower(title) like ?', ['%'.mb_strtolower($search).'%'])
                            ->orWhereRaw('lower(original_name) like ?', ['%'.mb_strtolower($search).'%'])
                            ->orWhereRaw('lower(path) like ?', ['%'.mb_strtolower($search).'%'])
                            ->orWhereRaw('lower(alt_text) like ?', ['%'.mb_strtolower($search).'%']))),

                    TextColumn::make('facts')
                        ->state(fn (Media $record): string => static::facts($record, withDate: false))
                        ->color('gray')
                        ->size('sm'),

                    TextColumn::make('no_alt')
                        ->state(fn (Media $record): ?string => blank($record->alt_text) ? 'No alt text' : null)
                        ->color('warning')
                        ->size('sm'),
                ])->space(1),
            ])
            ->contentGrid(['default' => 2, 'md' => 3, 'xl' => 4, '2xl' => 6])
            ->defaultSort('created_at', 'desc')
            ->paginated([24, 48, 96])
            ->defaultPaginationPageOption(48)
            ->filters([
                SelectFilter::make('collection')->options(static::collections()),

                Filter::make('no_alt')
                    ->label('Without alt text')
                    ->query(fn (Builder $query) => $query->where(fn ($q) => $q->whereNull('alt_text')->orWhere('alt_text', '')))
                    ->toggle(),

                Filter::make('no_name')
                    ->label('Without a name')
                    ->query(fn (Builder $query) => $query->whereNull('title'))
                    ->toggle(),
            ])
            ->recordActions([
                Action::make('copy_url')
                    ->label('Copy address')
                    ->tooltip('Copy address')
                    ->icon('heroicon-o-clipboard')
                    ->iconButton()
                    // It opened the picture in a new tab and copied nothing.
                    ->alpineClickHandler(fn (Media $record) => 'window.navigator.clipboard.writeText('
                        .Js::from(url($record->url))
                        .').then(() => new FilamentNotification().title("Address copied").success().send())'),
                EditAction::make(),
                static::deleteAction(),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    DeleteBulkAction::make()
                        ->modalDescription('A piece that uses one of them is left without that picture. This cannot be undone.'),
                ]),
            ]);
    }

    /** Says what would lose the picture, before it is lost. */
    public static function deleteAction(): DeleteAction
    {
        return DeleteAction::make()
            ->modalHeading('Delete this picture?')
            ->modalDescription(function (Media $record): string {
                $uses = $record->usedIn();

                return match ($uses->count()) {
                    0 => 'Nothing on the site uses it. This cannot be undone.',
                    1 => '“'.$uses->first()->title.'” uses it and would be left without a picture.',
                    default => $uses->count().' pieces use it and would be left without a picture.',
                };
            });
    }

    /** JPEG · 1200×630 · 184 KB · 3 Jan 2027 */
    private static function facts(Media $record, bool $withDate = true): string
    {
        return implode(' · ', array_filter([
            strtoupper(str_replace(['image/', 'svg+xml'], ['', 'svg'], (string) $record->mime_type)),
            $record->width && $record->height ? $record->width.'×'.$record->height : null,
            $record->size ? $record->human_size : null,
            $withDate ? $record->created_at?->format('j M Y') : null,
        ]));
    }

    private static function uses(Media $record): HtmlString
    {
        $uses = $record->usedIn();

        if ($uses->isEmpty()) {
            return new HtmlString('<span class="tp-sub">Nothing on the site uses it.</span>');
        }

        $lines = $uses->take(8)->map(fn ($piece): string => '<li><a href="'.e((string) Desk::editUrl($piece)).'">'.e($piece->title).'</a></li>');

        return new HtmlString('<ul class="tp-uses">'.$lines->implode('').'</ul>'
            .($uses->count() > 8 ? '<span class="tp-sub">And '.($uses->count() - 8).' more.</span>' : ''));
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListMedia::route('/'),
            'edit' => Pages\EditMedia::route('/{record}/edit'),
        ];
    }
}
