<?php

namespace App\Filament\Resources\GuideResource\Pages;

use App\Filament\Components\SeoFields;
use App\Filament\Concerns\KeepsTheDraft;
use App\Filament\Concerns\PublishesAPiece;
use App\Filament\Resources\GuideResource;
use Filament\Resources\Pages\CreateRecord;
use Filament\Support\Enums\Width;

class CreateGuide extends CreateRecord
{
    use KeepsTheDraft;
    use PublishesAPiece;

    protected static string $resource = GuideResource::class;

    protected static ?string $title = 'New guide';

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }

    protected function canSchedule(): bool
    {
        return false;
    }

    /** `guides` keeps the search title and description in columns of its own names. */
    protected function seoState(callable $get): array
    {
        return SeoFields::state($get, null, 'seo_title', 'seo_description', 'guides');
    }
}
