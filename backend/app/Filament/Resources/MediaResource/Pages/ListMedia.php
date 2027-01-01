<?php

namespace App\Filament\Resources\MediaResource\Pages;

use App\Filament\Resources\MediaResource;
use App\Filament\Widgets\MediaPulse;
use App\Models\Media;
use App\Services\AltTextService;
use Filament\Actions\Action;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Select;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\ListRecords;
use Filament\Support\Enums\Width;

class ListMedia extends ListRecords
{
    protected static string $resource = MediaResource::class;

    protected static ?string $title = 'Media library';

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }

    protected function getHeaderActions(): array
    {
        return [
            // Several at once: a trailer's worth of screenshots was twelve visits.
            Action::make('upload')
                ->label('Upload pictures')
                ->visible(fn (): bool => MediaResource::canCreate())
                ->modalHeading('Upload pictures')
                ->modalWidth('2xl')
                ->modalSubmitActionLabel('Add to the library')
                ->schema([
                    FileUpload::make('pictures')
                        ->hiddenLabel()
                        ->disk('public')
                        ->directory('media')
                        ->image()
                        ->multiple()
                        ->maxFiles(20)
                        ->maxSize(10240)
                        ->panelLayout('grid')
                        ->storeFileNamesIn('names')
                        ->required()
                        ->helperText('Up to 20 at once, 10 MB each. Each one is called what its file is called.'),

                    Select::make('collection')
                        ->options(MediaResource::collections())
                        ->default('default')
                        ->selectablePlaceholder(false)
                        ->native(false),
                ])
                ->action(function (array $data): void {
                    foreach ($data['pictures'] as $path) {
                        $name = $data['names'][$path] ?? null;

                        Media::keep($path, $name, AltTextService::suggest($name), $data['collection']);
                    }

                    $n = count($data['pictures']);

                    Notification::make()
                        ->title($n === 1 ? 'Picture added' : $n.' pictures added')
                        ->success()
                        ->send();
                }),
        ];
    }

    /** @return array<int, class-string> */
    protected function getHeaderWidgets(): array
    {
        return [MediaPulse::class];
    }
}
