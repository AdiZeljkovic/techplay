<?php

namespace App\Filament\Resources\GameResource\Pages;

use App\Filament\Components\GameFields;
use App\Filament\Resources\GameResource;
use App\Models\Game;
use App\Models\GameListItem;
use App\Models\UserGame;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\DeleteAction;
use Filament\Resources\Pages\EditRecord;
use Filament\Support\Enums\Width;
use Illuminate\Support\Str;

class EditGame extends EditRecord
{
    protected static string $resource = GameResource::class;

    public function getMaxContentWidth(): Width
    {
        return Width::Full;
    }

    /** The name is the first field; above it, "Edit" and the name said it twice. */
    public function getHeading(): string
    {
        return 'Edit game';
    }

    public function getSubheading(): string
    {
        $shelves = $this->shelves();

        return GameResource::google($this->getRecord()).'.'
            .($shelves ? ' On '.$shelves.' '.Str::plural('shelf', $shelves).'.' : '');
    }

    protected function mutateFormDataBeforeFill(array $data): array
    {
        return GameFields::toForm($data);
    }

    protected function mutateFormDataBeforeSave(array $data): array
    {
        /** @var Game $game */
        $game = $this->getRecord();

        return GameFields::toRecord($data, $game);
    }

    /** The lock a correction sets is on the screen as soon as it is saved. */
    protected function afterSave(): void
    {
        $this->refreshFormData(['locked_fields', 'critic_scores', 'release_precision']);
    }

    protected function getHeaderActions(): array
    {
        return [
            Action::make('onSite')
                ->label('View on site')
                ->icon('heroicon-o-arrow-top-right-on-square')
                ->color('gray')
                ->url(fn (): string => GameResource::siteUrl($this->getRecord()), shouldOpenInNewTab: true),

            ActionGroup::make([
                DeleteAction::make()
                    ->modalDescription(fn (): string => $this->loss()),
            ])->color('gray'),
        ];
    }

    private function shelves(): int
    {
        return UserGame::where('game_id', $this->getRecord()->getKey())->count();
    }

    /** A game is on people's shelves and lists, and goes from them too. */
    private function loss(): string
    {
        $goes = array_filter([
            'shelf' => $this->shelves(),
            'list' => GameListItem::where('game_id', $this->getRecord()->getKey())->count(),
        ]);

        $says = implode(' and ', array_map(fn (int $n, string $what): string => $n.' '.Str::plural($what, $n), $goes, array_keys($goes)));

        return 'The page disappears from the site'.($says ? ', and the game from '.$says.' of our members' : '').'. This cannot be undone.';
    }
}
