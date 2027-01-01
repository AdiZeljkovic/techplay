<?php

namespace App\Filament\Resources\MediaResource\Pages;

use App\Filament\Resources\MediaResource;
use Filament\Resources\Pages\EditRecord;
use Filament\Support\Enums\Width;

class EditMedia extends EditRecord
{
    protected static string $resource = MediaResource::class;

    protected static ?string $title = 'Picture';

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }

    protected function getHeaderActions(): array
    {
        return [
            MediaResource::deleteAction()->color('gray'),
        ];
    }
}
