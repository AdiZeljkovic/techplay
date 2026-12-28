<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\FunnelAnalytics;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;

class TrackingController extends Controller
{
    use ApiResponse;

    /**
     * POST /track/event — first-party funnel counter (auth-only, whitelisted
     * event names, aggregate daily counts in Redis; no per-user data stored).
     */
    public function recordEvent(Request $request)
    {
        $validated = $request->validate([
            'event' => 'required|string|max:40',
        ]);

        if (! in_array($validated['event'], FunnelAnalytics::CLIENT_EVENTS, true)) {
            return $this->error('Unknown event', 422);
        }

        FunnelAnalytics::increment($validated['event']);

        return $this->success(['recorded' => true]);
    }
}
