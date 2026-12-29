<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Redirect;

class RedirectController extends Controller
{
    /** Read by next.config.ts at build time, so a change here waits for the next build. */
    public function index()
    {
        return response()->json(Redirect::inForce());
    }
}
