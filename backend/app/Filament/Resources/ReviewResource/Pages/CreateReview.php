<?php

namespace App\Filament\Resources\ReviewResource\Pages;

use App\Filament\Concerns\KeepsTheDraft;
use App\Filament\Concerns\PublishesAPiece;
use App\Filament\Resources\ReviewResource;
use Filament\Resources\Pages\CreateRecord;
use Filament\Support\Enums\Width;

class CreateReview extends CreateRecord
{
    use KeepsTheDraft;
    use PublishesAPiece;

    protected static string $resource = ReviewResource::class;

    protected static ?string $title = 'New review';

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }
}
