<?php

namespace App\Filament\Resources\OrderResource\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\OrderResource;
use Filament\Resources\Pages\EditRecord;

class EditOrder extends EditRecord
{
    use OpensOneRecord;

    protected static string $resource = OrderResource::class;

    public function getHeading(): string
    {
        return 'Order '.$this->getRecord()->getKey();
    }

    protected function loss(): string
    {
        return 'The order goes, with what was bought and what was paid, and no money is given back. "Cancelled" keeps the record.';
    }
}
