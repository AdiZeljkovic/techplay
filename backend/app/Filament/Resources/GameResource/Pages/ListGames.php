<?php

namespace App\Filament\Resources\GameResource\Pages;

use App\Filament\Resources\GameResource;
use App\Filament\Widgets\GamesPulse;
use App\Models\Article;
use Filament\Actions\CreateAction;
use Filament\Resources\Pages\ListRecords;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Support\Enums\Width;
use Illuminate\Database\Eloquent\Builder;

class ListGames extends ListRecords
{
    /** `popularity` from here up is the top three in a hundred of what IGDB measures. */
    public const KNOWN = 9700;

    protected static string $resource = GameResource::class;

    protected function getHeaderActions(): array
    {
        return [CreateAction::make()];
    }

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }

    /**
     * The four ways somebody comes looking, out of a third of a million rows.
     * No counts on them: counting is the one thing this table is slow at.
     */
    public function getTabs(): array
    {
        return [
            'new' => Tab::make('Newest here'),
            'soon' => Tab::make('Coming out')
                ->modifyQueryUsing(fn (Builder $query) => $query->where('released', '>=', today()->toDateString())),
            'known' => Tab::make('Most popular')
                ->modifyQueryUsing(fn (Builder $query) => $query->where('popularity', '>=', self::KNOWN)),
            'covered' => Tab::make('We wrote about')
                ->modifyQueryUsing(fn (Builder $query) => $query->whereIn('id', Article::query()
                    ->where('status', 'published')->whereNotNull('game_id')->select('game_id'))),
        ];
    }

    /** @return array<int, class-string> */
    protected function getHeaderWidgets(): array
    {
        return [GamesPulse::class];
    }
}
