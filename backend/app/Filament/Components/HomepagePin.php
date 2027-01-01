<?php

namespace App\Filament\Components;

use App\Models\Article;
use Filament\Actions\Action;
use Filament\Notifications\Notification;
use Illuminate\Support\Facades\Gate;

/**
 * Puts a published story on the homepage or takes it off, from any list.
 */
class HomepagePin
{
    public static function make(): Action
    {
        return Action::make('pin')
            ->label(fn (Article $record): string => $record->is_featured_in_hero ? 'Take off the homepage' : 'Put on the homepage')
            ->icon(fn (Article $record): string => $record->is_featured_in_hero ? 'heroicon-s-home' : 'heroicon-o-home')
            ->color('gray')
            ->iconButton()
            ->visible(fn (Article $record): bool => $record->status === 'published' && Gate::allows('update', $record))
            ->requiresConfirmation()
            ->modalDescription(fn (Article $record): string => $record->is_featured_in_hero
                ? 'It stays published. The next pinned story moves up.'
                : 'It leads the site, ahead of everything older. The last of the five makes room.')
            ->action(function (Article $record, $livewire): void {
                // Through the model: the observer is what tells the site.
                $record->update(['is_featured_in_hero' => ! $record->is_featured_in_hero]);

                Notification::make()
                    ->title($record->is_featured_in_hero ? 'On the homepage' : 'Taken off the homepage')
                    ->body($record->title)
                    ->success()
                    ->send();

                $livewire->dispatch('homepage-changed');
            });
    }
}
