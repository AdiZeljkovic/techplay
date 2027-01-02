<?php

namespace App\Filament\Resources\ReportResource\Pages;

use App\Filament\Resources\ReportResource;
use Filament\Resources\Pages\ListRecords;
use Filament\Schemas\Components\Tabs\Tab;
use Illuminate\Database\Eloquent\Builder;

class ListReports extends ListRecords
{
    protected static string $resource = ReportResource::class;

    public function getTabs(): array
    {
        return [
            'pending' => Tab::make('Waiting')
                ->modifyQueryUsing(fn (Builder $query) => $query->where('status', 'pending')),
            'answered' => Tab::make('Answered')
                ->modifyQueryUsing(fn (Builder $query) => $query->where('status', '!=', 'pending')),
        ];
    }
}
