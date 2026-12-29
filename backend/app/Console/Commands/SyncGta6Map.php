<?php

namespace App\Console\Commands;

use App\Services\Gta6\LeonidaMap;
use App\Services\RevalidationService;
use Illuminate\Console\Command;
use Throwable;

/** Bring the GTA 6 map up to date with the open project it is drawn from. */
class SyncGta6Map extends Command
{
    protected $signature = 'gta6:map-sync {--snapshot : Load the copy in the repository instead of downloading}';

    protected $description = 'Update the pins of the GTA 6 interactive map';

    public function handle(LeonidaMap $map, RevalidationService $frontend): int
    {
        try {
            $count = $this->option('snapshot') ? $map->snapshot() : $map->download();
        } catch (Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        if (! $this->option('snapshot')) {
            $frontend->revalidatePaths(['/gta6', '/gta6/map'], ['gta6-map']);
        }

        $this->info("{$count} places on the map.");

        return self::SUCCESS;
    }
}
