<?php

namespace App\Filament\Widgets;

use App\Models\Guide;
use App\Services\Readers;
use Illuminate\Support\Carbon;

/**
 * Guides are their own model on their own table, so they cannot share
 * `DeskPulse` — but they answer the same question, and against their own
 * cadence they read very differently from the article desks: a median gap of
 * about five weeks means twenty-four days of quiet is early, not late.
 */
class GuidesPulse extends ListPulse
{
    protected function pulse(): array
    {
        // Published only, by the calendar: the same count as the article desks.
        $out = Guide::where('status', 'published')->where('published_at', '<=', now());

        $last = (clone $out)->max('published_at');
        $daysSince = $last
            ? (float) Carbon::parse($last)->startOfDay()->diffInDays(now()->startOfDay())
            : null;

        $median = static::medianGap((clone $out)->pluck('published_at'));

        $inThirty = (clone $out)->where('published_at', '>=', now()->subDays(30))->count();
        $readers = array_sum(Readers::of((clone $out)->where('published_at', '>=', now()->subDays(30))->get(['id', 'slug'])));
        $unfinished = Guide::where('status', '<>', 'published')->count();

        $figures = [
            ['label' => 'Published, 30 days', 'value' => (string) $inThirty],
            ['label' => 'Readers of those', 'value' => static::compact($readers)],
            ['label' => 'Guides in all', 'value' => (string) Guide::count()],
        ];

        if ($unfinished > 0) {
            $figures[] = ['label' => 'Not published yet', 'value' => (string) $unfinished, 'tone' => 'warn'];
        }

        return [
            'lead' => [
                'label' => 'Since the last guide',
                'value' => match ($daysSince) {
                    null => '—',
                    0.0 => 'Today',
                    default => (string) (int) $daysSince,
                },
                'unit' => $daysSince ? ((int) $daysSince === 1 ? 'day' : 'days') : '',
                'tone' => static::lateness($daysSince, $median),
            ],
            'figures' => $figures,
            'note' => $median === null
                ? 'Too few to know a normal rhythm yet.'
                : 'Normally one every '.round($median).' days.',
        ];
    }
}
