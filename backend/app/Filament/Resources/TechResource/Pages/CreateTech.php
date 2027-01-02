<?php

namespace App\Filament\Resources\TechResource\Pages;

use App\Filament\Concerns\KeepsTheDraft;
use App\Filament\Concerns\PublishesAPiece;
use App\Filament\Resources\TechResource;
use Filament\Resources\Pages\CreateRecord;
use Filament\Support\Enums\Width;

class CreateTech extends CreateRecord
{
    use KeepsTheDraft;
    use PublishesAPiece;

    protected static string $resource = TechResource::class;

    protected static ?string $title = 'New hardware piece';

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }
}
