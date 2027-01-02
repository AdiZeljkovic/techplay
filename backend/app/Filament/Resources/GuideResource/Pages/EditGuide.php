<?php

namespace App\Filament\Resources\GuideResource\Pages;

use App\Filament\Components\SeoFields;
use App\Filament\Concerns\EditsAPiece;
use App\Filament\Concerns\KeepsTheDraft;
use App\Filament\Concerns\PublishesAPiece;
use App\Filament\Resources\GuideResource;
use Filament\Resources\Pages\EditRecord;
use Filament\Support\Enums\Width;

class EditGuide extends EditRecord
{
    use EditsAPiece;
    use KeepsTheDraft;
    use PublishesAPiece;

    protected static string $resource = GuideResource::class;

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
        return SeoFields::state($get, $this->getRecord(), 'seo_title', 'seo_description', 'guides');
    }
}
