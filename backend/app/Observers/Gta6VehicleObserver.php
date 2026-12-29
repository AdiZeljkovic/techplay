<?php

namespace App\Observers;

use App\Models\Gta6Vehicle;
use App\Services\RevalidationService;
use Illuminate\Support\Facades\Cache;

class Gta6VehicleObserver
{
    // Filament vehicle class options (must match Filament resource select options)
    private const CLASSES = [
        'Super', 'Sports', 'Sedan', 'Coupe', 'SUV', 'Muscle',
        'Off-Road', 'Motorcycle', 'Boat', 'Aircraft', 'Helicopter',
        'Commercial', 'Emergency', 'Utility',
    ];

    public function saved(Gta6Vehicle $vehicle): void
    {
        $this->clearCache();
        // Detail pages were removed — vehicles are a showcase-only listing
        app(RevalidationService::class)->revalidatePaths(['/gta6/vehicles']);
    }

    public function deleted(Gta6Vehicle $vehicle): void
    {
        $this->clearCache();
        app(RevalidationService::class)->revalidatePaths(['/gta6/vehicles']);
    }

    private function clearCache(): void
    {

        // Unfiltered list
        Cache::forget('gta6.vehicles.'.md5(serialize(['search' => null, 'class' => null])));

        // Class-filtered lists
        foreach (self::CLASSES as $class) {
            Cache::forget('gta6.vehicles.'.md5(serialize(['search' => null, 'class' => $class])));
        }
    }
}
