<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Redirect;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;

class RedirectController extends Controller
{
    use ApiResponse;

    /** Read by next.config.ts at build time, so a change here waits for the next build. */
    public function index()
    {
        return response()->json(Redirect::inForce());
    }

    /** Asked by the site when it finds no article at an address, so a rename works at once. */
    public function follow(Request $request)
    {
        $address = $request->query('address');

        // Anybody can type an address, and the database refuses some bytes.
        $lead = is_string($address) && preg_match('#^/[\w./~-]{1,500}$#u', $address) ? Redirect::follow($address) : null;

        return $lead ? $this->success($lead) : $this->notFound();
    }
}
