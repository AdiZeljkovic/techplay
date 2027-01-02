<?php

namespace App\Filament\Resources\QuestResource\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\QuestResource;
use Filament\Resources\Pages\EditRecord;

class EditQuest extends EditRecord
{
    use OpensOneRecord;

    protected static string $resource = QuestResource::class;

    protected function loss(): string
    {
        return 'Everybody\'s progress on it goes too. Turning it off takes it from the board and keeps that.';
    }
}
