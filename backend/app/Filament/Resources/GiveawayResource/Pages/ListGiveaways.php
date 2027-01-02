<?php

namespace App\Filament\Resources\GiveawayResource\Pages;

use App\Filament\Resources\GiveawayResource;
use Filament\Actions\CreateAction;
use Filament\Resources\Pages\ListRecords;
use Filament\Schemas\Components\Tabs\Tab;
use Illuminate\Database\Eloquent\Builder;

class ListGiveaways extends ListRecords
{
    protected static string $resource = GiveawayResource::class;

    protected function getHeaderActions(): array
    {
        return [
            CreateAction::make(),
        ];
    }

    /** @return array<string, Tab> */
    public function getTabs(): array
    {
        $due = GiveawayResource::unfinishedDraws()->count();

        return [
            'all' => Tab::make('All'),
            'running' => Tab::make('Running')
                ->modifyQueryUsing(fn (Builder $query) => $query->active()),
            'due' => Tab::make('Waiting for a draw')
                ->badge($due ?: null)
                ->badgeColor('warning')
                ->modifyQueryUsing(fn (Builder $query) => $query->whereIn('id', GiveawayResource::unfinishedDraws()->select('id'))),
        ];
    }
}
