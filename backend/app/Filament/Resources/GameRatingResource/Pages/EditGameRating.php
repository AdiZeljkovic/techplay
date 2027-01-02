<?php

namespace App\Filament\Resources\GameRatingResource\Pages;

use App\Filament\Resources\GameRatingResource;
use App\Filament\Resources\GameResource;
use App\Models\GameRating;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\DeleteAction;
use Filament\Resources\Pages\EditRecord;

class EditGameRating extends EditRecord
{
    protected static string $resource = GameRatingResource::class;

    public function getHeading(): string
    {
        return GameRatingResource::gameName($this->rating());
    }

    public function getSubheading(): string
    {
        $rating = $this->rating();

        return ($rating->user?->username ?? 'Somebody no longer here').', '.$rating->created_at?->format('j M Y');
    }

    protected function getHeaderActions(): array
    {
        return [
            Action::make('game')
                ->label('Open the game')
                ->color('gray')
                ->url(fn (): ?string => $this->rating()->game
                    ? GameResource::getUrl('edit', ['record' => $this->rating()->game])
                    : null)
                ->visible(fn (): bool => $this->rating()->game !== null),
            Action::make('onSite')
                ->label('View on site')
                ->icon('heroicon-o-arrow-top-right-on-square')
                ->color('gray')
                ->url(fn (): ?string => GameRatingResource::siteUrl($this->rating()), shouldOpenInNewTab: true)
                ->visible(fn (): bool => GameRatingResource::siteUrl($this->rating()) !== null),
            ActionGroup::make([DeleteAction::make()])->color('gray'),
        ];
    }

    private function rating(): GameRating
    {
        /** @var GameRating */
        return $this->getRecord();
    }
}
