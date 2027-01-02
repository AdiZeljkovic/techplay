<?php

namespace App\Filament\Widgets;

use App\Filament\Resources\GameResource;
use App\Models\Game;

/**
 * The games about to come out, and which of their pages are not ready.
 *
 * Not the size of the catalogue: a third of a million is nothing anybody acts
 * on. The pages people open this month are, and "Coming out" with the Missing
 * filter lists every one of them.
 */
class GamesPulse extends ListPulse
{
    private const DAYS = 30;

    protected function pulse(): array
    {
        $pictures = GameResource::NO_PICTURES;

        $soon = Game::query()
            ->whereBetween('released', [today()->toDateString(), today()->addDays(self::DAYS)->toDateString()])
            ->toBase()
            ->selectRaw('count(*) as games, count(*) filter (where cover_url is null) as cover, '
                ."count(*) filter (where description is null) as text, count(*) filter (where {$pictures}) as pictures")
            ->first();

        return [
            'lead' => [
                'label' => 'out in the next '.self::DAYS.' days',
                'value' => (string) $soon->games,
                'unit' => (int) $soon->games === 1 ? 'game' : 'games',
            ],
            'figures' => [
                ['label' => 'Without a cover', 'value' => static::compact((int) $soon->cover)],
                ['label' => 'Without a description', 'value' => static::compact((int) $soon->text)],
                ['label' => 'Without pictures', 'value' => static::compact((int) $soon->pictures)],
            ],
        ];
    }
}
