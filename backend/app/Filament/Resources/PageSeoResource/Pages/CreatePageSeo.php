<?php

namespace App\Filament\Resources\PageSeoResource\Pages;

use App\Filament\Resources\PageSeoResource;
use App\Models\PageSeo;
use Filament\Resources\Pages\CreateRecord;

class CreatePageSeo extends CreateRecord
{
    protected static string $resource = PageSeoResource::class;

    /** "This page has none" is remembered for an hour too. */
    protected function afterCreate(): void
    {
        PageSeo::forgetCache($this->getRecord()->page_path);
    }
}
