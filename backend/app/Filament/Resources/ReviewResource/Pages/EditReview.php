<?php

namespace App\Filament\Resources\ReviewResource\Pages;

use App\Filament\Concerns\EditsAPiece;
use App\Filament\Concerns\KeepsTheDraft;
use App\Filament\Concerns\PublishesAPiece;
use App\Filament\Resources\ReviewResource;
use Filament\Resources\Pages\EditRecord;
use Filament\Support\Enums\Width;

class EditReview extends EditRecord
{
    use EditsAPiece;
    use KeepsTheDraft;
    use PublishesAPiece;

    protected static string $resource = ReviewResource::class;

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }
}
