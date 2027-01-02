<?php

namespace App\Filament\Components;

use Filament\Actions\Action;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Js;

/**
 * A button that copies an address and then says so.
 *
 * Both of the panel's copy buttons said so and copied nothing. Filament puts a
 * backslash before a double quote in an attribute, which HTML reads as its end,
 * so every string goes through Js::from(); and an `x-on:click` passed as an
 * extra attribute is not printed at all inside a menu.
 */
class CopyAddress
{
    /** @param  \Closure(Model): string  $address */
    public static function make(string $name, string $label, \Closure $address): Action
    {
        return Action::make($name)
            ->label($label)
            ->alpineClickHandler(fn (Model $record): string => 'window.navigator.clipboard.writeText('
                .Js::from($address($record))
                .').then(() => new FilamentNotification().title('.Js::from('Address copied').').success().send())');
    }
}
