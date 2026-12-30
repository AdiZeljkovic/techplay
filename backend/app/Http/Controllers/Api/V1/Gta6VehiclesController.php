<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Gta6Vehicle;
use App\Services\CacheService;
use App\Services\Gta6\LeonidaMap;
use App\Services\SanitizationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class Gta6VehiclesController extends Controller
{
    use ApiResponse;

    /**
     * GET /api/v1/gta6/vehicles
     */
    public function index(Request $request, LeonidaMap $map): JsonResponse
    {
        $search = $request->input('search');
        $class = $request->input('class');

        $cacheKey = 'gta6.vehicles.'.md5(serialize(compact('search', 'class')));

        $data = Cache::remember($cacheKey, CacheService::TTL_DAY, function () use ($search, $class, $map) {
            $query = Gta6Vehicle::query()->where('is_published', true);

            if ($class) {
                $query->where('vehicle_class', $class);
            }

            if ($search) {
                $query->where('name', 'ilike', SanitizationService::like($search));
            }

            $items = $query
                ->select(['id', 'slug', 'name', 'vehicle_class', 'real_equivalent', 'image', 'status'])
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get();
            $spots = $map->tally('vehicle', $items->pluck('name'));

            return $items->each(fn (Gta6Vehicle $i) => $i->setAttribute('spots', $spots[$i->name]));
        });

        return $this->success($data);
    }
}
