<?php

namespace App\Filament\Resources\GameResource\Pages;

use App\Filament\Components\GameFields;
use App\Filament\Resources\GameResource;
use Filament\Resources\Pages\CreateRecord;
use Filament\Support\Enums\Width;

class CreateGame extends CreateRecord
{
    protected static string $resource = GameResource::class;

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }

    protected function mutateFormDataBeforeCreate(array $data): array
    {
        return GameFields::toRecord($data);
    }
}
