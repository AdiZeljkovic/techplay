<?php

namespace App\Filament\Resources\GiveawayResource\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\GiveawayResource;
use Filament\Resources\Pages\EditRecord;

class EditGiveaway extends EditRecord
{
    use OpensOneRecord {
        getHeaderActions as private openedActions;
    }

    protected static string $resource = GiveawayResource::class;

    protected function siteUrl(): string
    {
        return $this->getRecord()->getPublicUrl();
    }

    protected function loss(): string
    {
        $entered = $this->getRecord()->getEntryCount();

        return $entered > 0
            ? 'With it go the '.number_format($entered).' people who entered, their points and who won. "Cancelled" keeps all of that.'
            : 'Nobody has entered it.';
    }

    protected function getHeaderActions(): array
    {
        return [
            GiveawayResource::drawOne(),
            GiveawayResource::drawAll(),
            GiveawayResource::entrants(),
            GiveawayResource::copyLink(),
            ...$this->openedActions(),
        ];
    }
}
