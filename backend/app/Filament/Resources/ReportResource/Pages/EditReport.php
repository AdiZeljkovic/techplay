<?php

namespace App\Filament\Resources\ReportResource\Pages;

use App\Filament\Resources\ReportResource;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\DeleteAction;
use Filament\Resources\Pages\EditRecord;

class EditReport extends EditRecord
{
    protected static string $resource = ReportResource::class;

    public function getHeading(): string
    {
        return 'Report';
    }

    protected function getHeaderActions(): array
    {
        return [
            ...array_map(
                fn (Action $answer): Action => $answer->color('gray')->after(fn () => $this->redirect(ReportResource::getUrl('index'))),
                ReportResource::answers(),
            ),
            ActionGroup::make([
                DeleteAction::make()->modalDescription('Only the report goes. What was reported stays where it is. This cannot be undone.'),
            ])->color('gray'),
        ];
    }
}
