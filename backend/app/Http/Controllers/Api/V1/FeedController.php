<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Feed\ContentFeed;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/**
 * Everything the site publishes, as one stream — and the same stream reordered
 * around what a reader has shown interest in.
 *
 * The two are the same content. "For you" hides nothing; it only changes what
 * comes first, and says why.
 */
class FeedController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ContentFeed $feed) {}

    /**
     * GET /feed/latest?type=all|news|reviews|tech|guides&page=1&limit=24
     *
     * Newest first, across articles and guides alike.
     */
    public function latest(Request $request): JsonResponse
    {
        $type = ContentFeed::resolveType($request->query('type'));

        if ($type === false) {
            return $this->error('Unknown feed type.', 422);
        }

        $limit = min(48, max(1, (int) $request->query('limit', 24)));
        $page = max(1, (int) $request->query('page', 1));

        $payload = Cache::remember(
            sprintf('feed.latest.v2.%s.%d.%d', $type ?? 'all', $limit, $page),
            300,
            function () use ($type, $limit, $page) {
                $paginator = $this->feed->query($type)->paginate($limit, ['*'], 'page', $page);

                return [
                    'items' => $this->feed->hydrate(collect($paginator->items()))->all(),
                    'meta' => [
                        'current_page' => $paginator->currentPage(),
                        'last_page' => $paginator->lastPage(),
                        'total' => $paginator->total(),
                    ],
                ];
            }
        );

        return $this->success($payload);
    }
}
