<?php

namespace App\Filament\Resources\ProductResource\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\ProductResource;
use App\Models\OrderItem;
use Filament\Resources\Pages\EditRecord;

class EditProduct extends EditRecord
{
    use OpensOneRecord;

    protected static string $resource = ProductResource::class;

    /** `order_items.product_id` cascades: deleting it would empty the receipts. */
    protected function kept(): ?string
    {
        return OrderItem::where('product_id', $this->getRecord()->getKey())->exists()
            ? 'Somebody has bought this, so it cannot be deleted: it would disappear from their order too. Turn off "In the shop" instead.'
            : null;
    }

    protected function loss(): string
    {
        return 'Nobody has bought it yet, so only its page goes.';
    }
}
