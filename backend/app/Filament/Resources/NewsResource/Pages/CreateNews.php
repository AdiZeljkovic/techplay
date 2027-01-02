<?php

namespace App\Filament\Resources\NewsResource\Pages;

use App\Filament\Concerns\KeepsTheDraft;
use App\Filament\Concerns\PublishesAPiece;
use App\Filament\Resources\NewsResource;
use Filament\Resources\Pages\CreateRecord;
use Filament\Support\Enums\Width;

class CreateNews extends CreateRecord
{
    use KeepsTheDraft;
    use PublishesAPiece;

    protected static string $resource = NewsResource::class;

    protected static ?string $title = 'New story';

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }
}
