<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\PiecePreview;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

/**
 * What the site's /preview page draws. The key is the whole permission: forty
 * random characters, made only on the writing screen, good for an hour.
 *
 * The action is called `show` because that is what tells the resources to send
 * an article whole rather than as a card.
 */
class PreviewController extends Controller
{
    use ApiResponse;

    public function show(string $key): JsonResponse
    {
        $kept = PiecePreview::get($key);

        if ($kept === null) {
            return $this->notFound('This preview has expired.')->header('Cache-Control', 'no-store');
        }

        return $this->success(PiecePreview::read($kept))->header('Cache-Control', 'no-store');
    }
}
