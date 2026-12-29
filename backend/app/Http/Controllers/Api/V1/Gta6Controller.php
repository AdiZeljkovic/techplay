<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Gta6\LeonidaMap;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class Gta6Controller extends Controller
{
    use ApiResponse;

    /** GET /api/v1/gta6/map: every pin. The browser asks for this once and filters on its own. */
    public function map(LeonidaMap $map): JsonResponse
    {
        return $this->success($map->all())
            ->header('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    }

    /** GET /api/v1/gta6/map/counts: how many of each kind, for the pages that only talk about the map. */
    public function counts(LeonidaMap $map): JsonResponse
    {
        $all = $map->all();

        return $this->success(['updated' => $all['updated'], 'total' => count($all['spots']), 'counts' => $all['counts']])
            ->header('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    }
}
