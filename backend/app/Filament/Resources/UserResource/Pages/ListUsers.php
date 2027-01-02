<?php

namespace App\Filament\Resources\UserResource\Pages;

use App\Filament\Resources\UserResource;
use Filament\Actions\CreateAction;
use Filament\Resources\Pages\ListRecords;
use Filament\Schemas\Components\Tabs\Tab;
use Illuminate\Database\Eloquent\Builder;

class ListUsers extends ListRecords
{
    protected static string $resource = UserResource::class;

    public function getTitle(): string
    {
        return 'Users';
    }

    protected function getHeaderActions(): array
    {
        return [CreateAction::make()->label('Add somebody to the team')];
    }

    /** Who somebody comes here to find. */
    public function getTabs(): array
    {
        return [
            'all' => Tab::make('Everyone'),
            'staff' => Tab::make('The team')
                ->modifyQueryUsing(fn (Builder $query) => $query->whereHas('roles')),
            'banned' => Tab::make('Banned')
                ->modifyQueryUsing(fn (Builder $query) => $query->where(fn (Builder $either) => $either
                    ->where('is_banned', true)
                    ->orWhere('banned_until', '>', now()))),
            'unconfirmed' => Tab::make('E-mail not confirmed')
                ->modifyQueryUsing(fn (Builder $query) => $query
                    ->whereNull('email_verified_at')
                    ->where('email', 'not like', '%@deleted.techplay.gg')),
        ];
    }
}
