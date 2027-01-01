<?php

namespace App\Filament\Resources\GuideResource\Pages;

use App\Filament\Concerns\ListsByState;
use App\Filament\Resources\GuideResource;
use App\Filament\Widgets\GuidesPulse;
use Filament\Resources\Pages\ListRecords;
use Filament\Support\Enums\Width;

class ListGuides extends ListRecords
{
    use ListsByState;

    protected static string $resource = GuideResource::class;

    protected function canSchedule(): bool
    {
        return false;
    }

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }

    /** @return array<int, class-string> */
    protected function getHeaderWidgets(): array
    {
        return [GuidesPulse::class];
    }
}
