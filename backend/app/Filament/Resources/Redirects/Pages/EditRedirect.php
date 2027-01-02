<?php

namespace App\Filament\Resources\Redirects\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\Redirects\RedirectResource;
use Filament\Resources\Pages\EditRecord;

class EditRedirect extends EditRecord
{
    use OpensOneRecord;

    protected static string $resource = RedirectResource::class;

    protected function loss(): string
    {
        return 'Links to the old address, and Google, will find nothing there.';
    }
}
