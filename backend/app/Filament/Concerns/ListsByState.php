<?php

namespace App\Filament\Concerns;

use App\Filament\Components\Desk;
use Filament\Actions\CreateAction;
use Filament\Schemas\Components\Tabs\Tab;
use Illuminate\Database\Eloquent\Builder;

/**
 * Drafts, pending, scheduled and published as tabs over an article list.
 *
 * The question was always answerable, through a filter two clicks deep. It is
 * also the one asked every morning, so it is on the page, with a count wherever
 * something is waiting. A state nobody is in shows no count rather than a zero.
 */
trait ListsByState
{
    public function getTabs(): array
    {
        $counts = static::getResource()::getEloquentQuery()
            ->withoutEagerLoads()
            ->where('status', '<>', 'published')
            ->toBase()
            ->selectRaw('status, count(*) as n')
            ->groupBy('status')
            ->pluck('n', 'status');

        $tabs = ['all' => Tab::make('All')];

        foreach (Desk::states() as $state => $label) {
            // Guides have no scheduler behind them, so they are not offered it.
            if ($state === 'scheduled' && ! $this->canSchedule()) {
                continue;
            }

            $tabs[$state] = Tab::make($label)
                ->badge($counts[$state] ?? null)
                ->badgeColor('gray')
                ->modifyQueryUsing(fn (Builder $query) => $query->where('status', $state));
        }

        return $tabs;
    }

    /** In the page's header, so the list does not spend a row on one button. */
    protected function getHeaderActions(): array
    {
        return [CreateAction::make()];
    }

    protected function canSchedule(): bool
    {
        return true;
    }
}
