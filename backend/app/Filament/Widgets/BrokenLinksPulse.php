<?php

namespace App\Filament\Widgets;

use App\Console\Commands\ScanBrokenLinks;
use App\Models\BrokenLink;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

/**
 * How many links lead nowhere, and how long ago anybody looked.
 *
 * Only a dead link is work. Sites that refuse a robot or were slow that night
 * stood in the same total, so the strip said 59 with nothing left to fix.
 * When the last scan ran matters as much: one that quietly stopped looks
 * exactly like a week in which nothing broke.
 */
class BrokenLinksPulse extends ListPulse
{
    /** A few dozen rows, and the figure has to move when one is marked fixed. */
    protected const TTL = 0;

    protected function pulse(): array
    {
        $open = BrokenLink::query()->unfixed();
        $gone = (clone $open)->gone()->count();
        $scanned = Cache::get(ScanBrokenLinks::SCANNED_AT) ?? BrokenLink::max('last_checked_at');
        $days = $scanned ? (int) abs(now()->diffInDays(Carbon::parse($scanned))) : null;

        return [
            'lead' => [
                'label' => $gone === 0 ? 'Nothing to fix' : 'To fix in the text',
                'value' => (string) $gone,
                'unit' => $gone === 1 ? 'dead link' : 'dead links',
                'tone' => $gone === 0 ? 'good' : 'warn',
            ],
            'figures' => [
                ['label' => 'No answer', 'value' => (string) (clone $open)->unreachable()->count()],
                ['label' => 'Refused our check', 'value' => (string) (clone $open)->blocked()->count()],
                ['label' => 'Fixed so far', 'value' => (string) BrokenLink::where('is_fixed', true)->count()],
            ],
            'note' => match (true) {
                $days === null => 'Nothing has been checked yet.',
                $days === 0 => 'Checked today.',
                $days === 1 => 'Checked yesterday.',
                default => "Checked {$days} days ago.",
            },
        ];
    }
}
