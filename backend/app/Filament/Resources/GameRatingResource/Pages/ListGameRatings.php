<?php

namespace App\Filament\Resources\GameRatingResource\Pages;

use App\Filament\Resources\GameRatingResource;
use Filament\Resources\Pages\ListRecords;
use Filament\Support\Enums\Width;

class ListGameRatings extends ListRecords
{
    protected static string $resource = GameRatingResource::class;

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }
}
