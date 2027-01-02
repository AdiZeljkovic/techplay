<?php

namespace App\Filament\Resources\PageSeoResource\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\PageSeoResource;
use App\Models\PageSeo;
use Filament\Resources\Pages\EditRecord;

class EditPageSeo extends EditRecord
{
    use OpensOneRecord;

    protected static string $resource = PageSeoResource::class;

    public function getHeading(): string
    {
        return $this->getRecord()->page_name;
    }

    protected function siteUrl(): string
    {
        return config('app.frontend_url').$this->getRecord()->page_path;
    }

    protected function loss(): string
    {
        return 'The page stays and goes back to the title and description written into it.';
    }

    protected function afterSave(): void
    {
        PageSeo::forgetCache($this->getRecord()->page_path);
    }

    protected function afterDelete(): void
    {
        PageSeo::forgetCache($this->getRecord()->page_path);
    }
}
