<?php

namespace App\Filament\Concerns;

use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\DeleteAction;

/**
 * The top of an edit page: what it is, where readers see it, and deleting put
 * away behind the dots, with what goes along with it said before it is done.
 *
 * Delete used to be the only button up there, red and full size, on screens
 * people open to fix a comma.
 */
trait OpensOneRecord
{
    public function getHeading(): string
    {
        return 'Edit '.static::getResource()::getModelLabel();
    }

    /** The page a reader sees, when there is one. */
    protected function siteUrl(): ?string
    {
        return null;
    }

    /** What is lost with it, in a sentence. */
    protected function loss(): ?string
    {
        return null;
    }

    /** Why this one may not be deleted, when it may not. Said instead of the question. */
    protected function kept(): ?string
    {
        return null;
    }

    /** What has to be put right once it is gone. */
    protected function afterDelete(): void {}

    /** @return array<Action|ActionGroup> */
    protected function getHeaderActions(): array
    {
        return [
            Action::make('onSite')
                ->label('View on site')
                ->icon('heroicon-o-arrow-top-right-on-square')
                ->color('gray')
                ->url(fn (): ?string => $this->siteUrl(), shouldOpenInNewTab: true)
                ->visible(fn (): bool => $this->siteUrl() !== null),

            ActionGroup::make([
                DeleteAction::make()
                    ->modalDescription(fn (): string => $this->kept() ?? trim($this->loss().' This cannot be undone.'))
                    ->modalSubmitAction(fn (Action $action): Action|bool => $this->kept() ? false : $action)
                    ->before(fn (DeleteAction $action) => $this->kept() ? $action->halt() : null)
                    ->after(fn () => $this->afterDelete()),
            ])->color('gray'),
        ];
    }
}
