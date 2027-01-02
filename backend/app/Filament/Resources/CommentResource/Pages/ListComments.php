<?php

namespace App\Filament\Resources\CommentResource\Pages;

use App\Filament\Resources\CommentResource;
use Filament\Resources\Pages\ListRecords;
use Filament\Schemas\Components\Tabs\Tab;
use Illuminate\Database\Eloquent\Builder;

/**
 * Comments are written on the site and answered for here. There was a "New
 * comment" button; it led to a form with no way to say whose comment it was.
 */
class ListComments extends ListRecords
{
    protected static string $resource = CommentResource::class;

    public function getTabs(): array
    {
        return [
            'all' => Tab::make('Newest'),
            'pending' => Tab::make('Waiting')
                ->modifyQueryUsing(fn (Builder $query) => $query->where('status', 'pending')),
            'spam' => Tab::make('Hidden as spam')
                ->modifyQueryUsing(fn (Builder $query) => $query->where('status', 'spam')),
        ];
    }
}
