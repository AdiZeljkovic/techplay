<?php

namespace App\Filament\Resources\BrokenLinkResource\Pages;

use App\Filament\Resources\BrokenLinkResource;
use App\Filament\Widgets\BrokenLinksPulse;
use App\Jobs\ScanLinks;
use Filament\Actions\Action;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\ListRecords;
use Filament\Schemas\Components\Tabs\Tab;
use Illuminate\Database\Eloquent\Builder;

class ListBrokenLinks extends ListRecords
{
    protected static string $resource = BrokenLinkResource::class;

    /** Only the first is work. The others are kept apart so that it can be empty. */
    public function getTabs(): array
    {
        return [
            'gone' => Tab::make('Dead')
                ->modifyQueryUsing(fn (Builder $query) => $query->unfixed()->gone()),
            'silent' => Tab::make('No answer')
                ->modifyQueryUsing(fn (Builder $query) => $query->unfixed()->unreachable()),
            'refused' => Tab::make('Refused our check')
                ->modifyQueryUsing(fn (Builder $query) => $query->unfixed()->blocked()),
            'fixed' => Tab::make('Fixed')
                ->modifyQueryUsing(fn (Builder $query) => $query->where('is_fixed', true)),
        ];
    }

    protected function getHeaderActions(): array
    {
        return [
            // Every Sunday it runs on its own. This is for the moment after
            // something was fixed and the list should agree.
            Action::make('scan')
                ->label('Check all links now')
                ->icon('heroicon-m-arrow-path')
                ->color('gray')
                ->action(function (): void {
                    ScanLinks::dispatch();

                    Notification::make()
                        ->title('Checking every link in the background')
                        ->body('It takes a few minutes. Reload the page then.')
                        ->success()
                        ->send();
                }),
        ];
    }

    /** @return array<int, class-string> */
    protected function getHeaderWidgets(): array
    {
        return [BrokenLinksPulse::class];
    }
}
