<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\V1\ReviewResource;
use App\Models\Article; // Reverted to Article
use App\Services\CacheService; // Use correct resource
use App\Support\SectionPage;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Redis;

class ReviewController extends Controller
{
    use ApiResponse;

    /**
     * Display a listing of reviews.
     */
    public function index(Request $request)
    {
        $page = $request->input('page', 1);
        $category = $request->input('category', 'all');
        $cacheKey = "reviews.index.v5.page_{$page}.cat_{$category}";
        // Recorded so the observer can clear this exact variant; a listing
        // key carries page, category and search, and cannot be guessed.
        CacheService::rememberListingKey('reviews', $cacheKey);

        $resource = Cache::remember($cacheKey, CacheService::TTL_LONG, function () use ($request) {
            $query = Article::query()
                ->where('status', 'published')
                ->where('published_at', '<=', now())
                // IMPORTANT: Only show articles with category type 'reviews'
                ->whereHas('category', fn ($q) => $q->where('type', 'reviews'))
                ->with(['author:id,username,display_name,avatar_url', 'category']);

            // Handle category filtering
            if ($request->has('category') && $request->category !== 'all') {
                $categorySlug = $request->category;

                // 'reviews-latest' shows all reviews from all review categories (no extra filter)
                // The base query already filters by category type 'reviews'
                if ($categorySlug !== 'reviews-latest') {
                    $query->whereHas('category', function ($q) use ($categorySlug) {
                        $q->where('slug', $categorySlug);
                        if (is_numeric($categorySlug)) {
                            $q->orWhere('id', $categorySlug);
                        }
                    });
                }
            }

            $paginator = SectionPage::of($query->latest('published_at'));

            /*
             * `pagination`, beside what this endpoint already sends.
             *
             * Seven listing endpoints answered in six shapes, measured 7 Sep 2026.
             * This one is a resource collection, so the page numbers live under
             * `meta` and nothing named `success` appears at all. The block added
             * here is the same on every listing endpoint, so a client has one
             * place to look — and it is added rather than substituted, so nothing
             * reading `meta` today notices.
             */

            return ReviewResource::collection($paginator)
                ->additional(['pagination' => $this->paginationMeta($paginator)]);
        });

        return $resource->response()->header('Cache-Control', 'public, max-age=3600');
    }

    public function show($slug)
    {
        // Buffered through Redis and settled by FlushViewCounters every five
        // minutes. This used to be a direct UPDATE on every request — including
        // cache hits — which serialises the whole route on one row lock the
        // moment a story goes viral.
        try {
            $viewId = Article::where('slug', $slug)->value('id');
            if ($viewId) {
                Redis::incr('views:article:'.$viewId);
            }
        } catch (\Throwable) {
            // A counter must never take the page down.
        }

        $cacheKey = CacheService::articleShowKey('reviews', $slug);

        $resource = Cache::remember($cacheKey, CacheService::TTL_LONG, function () use ($slug) {
            $article = Article::where('slug', $slug)
                ->where('status', 'published')
                // IMPORTANT: Only show articles with category type 'reviews'
                ->whereHas('category', fn ($q) => $q->where('type', 'reviews'))
                ->with(['author:id,username,display_name,avatar_url,bio', 'category', 'game:id,slug,name,cover_url,released,rating,genres,platforms,critic_scores'])
                ->firstOrFail();

            return new ReviewResource($article);
        });

        return $resource->response()->header('Cache-Control', 'public, max-age=3600');
    }
}
