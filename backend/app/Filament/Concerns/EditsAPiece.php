<?php

namespace App\Filament\Concerns;

use App\Filament\Components\Desk;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\DeleteAction;

/**
 * The top of an article's edit page: what it is, what state it is in, and a way
 * to see it as a reader does.
 *
 * Filament's own heading is "Edit" and the whole title, directly above the
 * headline field holding the same title.
 */
trait EditsAPiece
{
    public function getHeading(): string
    {
        return 'Edit '.strtolower(Desk::of($this->getRecord())['name'] ?? static::getResource()::getModelLabel());
    }

    public function getSubheading(): string
    {
        $piece = $this->getRecord();
        $state = Desk::states()[$piece->status] ?? ucfirst((string) $piece->status);

        return match (true) {
            $piece->status === 'published' && $piece->published_at => $state.' '.$piece->published_at->format('j M Y, H:i'),
            $piece->status === 'scheduled' && $piece->published_at => 'Goes live '.$piece->published_at->format('j M Y, H:i'),
            default => $state.', last saved '.$piece->updated_at?->diffForHumans(),
        };
    }

    protected function getHeaderActions(): array
    {
        return [
            Action::make('studio')
                ->label('Video in Studio')
                ->icon('heroicon-o-film')
                ->color('gray')
                ->url(fn (): ?string => Desk::studioUrl($this->getRecord()), shouldOpenInNewTab: true)
                ->visible(fn (): bool => Desk::studioUrl($this->getRecord()) !== null),

            Action::make('onSite')
                ->label('View on site')
                ->icon('heroicon-o-arrow-top-right-on-square')
                ->color('gray')
                ->url(fn (): ?string => Desk::siteUrl($this->getRecord()), shouldOpenInNewTab: true)
                ->visible(fn (): bool => Desk::siteUrl($this->getRecord()) !== null),

            // Out of the way: deleting is rare, and it was only possible from the list.
            ActionGroup::make([
                DeleteAction::make()
                    ->modalDescription(fn (): string => Desk::siteUrl($this->getRecord()) === null
                        ? 'This cannot be undone.'
                        : 'Its page disappears from the site. This cannot be undone.'),
            ])->color('gray'),
        ];
    }
}
