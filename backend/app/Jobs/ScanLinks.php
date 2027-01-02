<?php

namespace App\Jobs;

use App\Console\Commands\ScanBrokenLinks;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Artisan;

/** The weekly scan, asked for by hand: minutes of network do not fit in a request. */
class ScanLinks implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 900;

    public int $tries = 1;

    public int $uniqueFor = 900;

    public function handle(): void
    {
        Artisan::call(ScanBrokenLinks::class, ['--limit' => 5000]);
    }
}
