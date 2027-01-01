<?php

namespace App\Filament\Widgets;

use App\Models\Article;
use App\Services\Readers;
use Illuminate\Support\Carbon;

/**
 * The strip above News, Reviews and Tech.
 *
 * All three are `Article` rows separated by their category type, so they share
 * everything except that type and one extra figure apiece.
 */
abstract class DeskPulse extends ListPulse
{
    /** Value of `categories.type` this desk files under. */
    protected static string $type = 'news';

    /** What one of these is called in the lead label. */
    protected static string $noun = 'story';

    /**
     * A figure only this desk has — Reviews carry a score, the others do not.
     *
     * @return array<int, array{label: string, value: string, tone?: string}>
     */
    protected function extraFigures(): array
    {
        return [];
    }

    protected function query()
    {
        return Article::whereHas('category', fn ($q) => $q->where('type', static::$type));
    }

    protected function pulse(): array
    {
        // Published only. A draft is saved with today's date in its publish
        // field, so counting every row made a quiet desk look busy. And by the
        // calendar, as on the dashboard, so the two never disagree by a day.
        $out = $this->query()->where('status', 'published')->where('published_at', '<=', now());

        $last = (clone $out)->max('published_at');
        $daysSince = $last
            ? (float) Carbon::parse($last)->startOfDay()->diffInDays(now()->startOfDay())
            : null;

        $median = static::medianGap(
            (clone $out)->where('published_at', '>=', now()->subYear())->pluck('published_at')
        );

        $tone = static::lateness($daysSince, $median);

        $inThirty = (clone $out)->where('published_at', '>=', now()->subDays(30))->count();
        $readers = array_sum(Readers::of((clone $out)->where('published_at', '>=', now()->subDays(30))
            ->with('category:id,type')->get(['id', 'slug', 'category_id'])));
        $unfinished = $this->query()->where('status', '<>', 'published')->count();

        $figures = array_merge([
            ['label' => 'Published, 30 days', 'value' => (string) $inThirty],
            ['label' => 'Readers of those', 'value' => static::compact($readers)],
        ], $this->extraFigures());

        /*
         * Only when there is something unfinished. A row reading "Drafts 0"
         * is space the eye learns to skip, and then it skips it on the day it
         * says three.
         */
        if ($unfinished > 0) {
            $figures[] = ['label' => 'Not published yet', 'value' => (string) $unfinished, 'tone' => 'warn'];
        }

        return [
            'lead' => [
                'label' => 'Since the last '.static::$noun,
                'value' => match ($daysSince) {
                    null => '—',
                    0.0 => 'Today',
                    default => (string) (int) $daysSince,
                },
                'unit' => $daysSince ? ((int) $daysSince === 1 ? 'day' : 'days') : '',
                'tone' => $tone,
            ],
            'figures' => $figures,
            /*
             * The sentence exists so the lead figure means something on its own.
             * "41 days" is only alarming next to "normally every 5".
             */
            'note' => match (true) {
                $median === null => null,
                // Three pieces filed together are hours apart as well, and that
                // desk does not publish several a day.
                $median < 1 => $inThirty >= 10 ? 'Normally several a day.' : null,
                default => 'Normally one every '.round($median).' '.(round($median) === 1.0 ? 'day' : 'days').'.',
            },
        ];
    }
}
