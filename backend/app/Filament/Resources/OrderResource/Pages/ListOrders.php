<?php

namespace App\Filament\Resources\OrderResource\Pages;

use App\Filament\Resources\OrderResource;
use Filament\Resources\Pages\ListRecords;

/**
 * Orders come from the shop. The "New order" button that stood here could not
 * make one: the form had no way to say what it cost, and the table needs it.
 */
class ListOrders extends ListRecords
{
    protected static string $resource = OrderResource::class;
}
