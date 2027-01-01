<?php

namespace App\Filament\Components;

/**
 * A stored key as somebody would say it: `games_completed` → "Games completed".
 *
 * Statuses and types were printed straight from their columns, so one list said
 * "approved", the next "Published", and a third "ratings_count".
 */
class Words
{
    public static function from(?string $key): string
    {
        return ucfirst(str_replace(['_', '-'], ' ', (string) $key));
    }
}
