<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One pin on the GTA 6 map. Written only by App\Services\Gta6\LeonidaMap. */
class GtaMapSpot extends Model
{
    protected $fillable = ['key', 'kind', 'type', 'name', 'description', 'area', 'real_place', 'edition', 'x', 'y'];

    protected function casts(): array
    {
        return ['x' => 'float', 'y' => 'float'];
    }
}
