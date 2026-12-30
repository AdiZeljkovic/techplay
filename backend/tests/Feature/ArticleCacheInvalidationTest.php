<?php

namespace Tests\Feature;

use App\Models\Article;
use App\Models\Category;
use App\Models\User;
use App\Services\CacheService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

/**
 * An edit has to reach the reader.
 *
 * On 19 Aug 2026 a journalist published a news item, saw it had no picture,
 * picked one, saved, uploaded another, saved again — and the article page kept
 * showing an empty hero. Nothing had failed. The controller cached the article
 * under `news.show.v3.{slug}` and the observer, on every save, cleared
 * `news.show.v2.{slug}`. Someone had bumped the version on one side only, and
 * for an hour after any edit the site served the copy from before it.
 *
 * The listing caches had drifted the same way, which is why the feed showed the
 * picture while the article did not — the two are different keys with different
 * lifetimes, and only one of them happened to have expired.
 *
 * These tests go through the HTTP endpoints rather than asserting on key
 * strings, because a test that repeats the key is a test that drifts with it.
 */
class ArticleCacheInvalidationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Cache::flush();
    }

    private function publishedArticle(string $categoryType = 'news', array $attributes = []): Article
    {
        $category = Category::firstOrCreate(
            ['slug' => $categoryType.'-cache-test'],
            ['name' => ucfirst($categoryType), 'type' => $categoryType],
        );

        return Article::factory()->create(array_merge([
            'category_id' => $category->id,
            'author_id' => User::factory()->create()->id,
            'status' => 'published',
            'published_at' => now()->subMinute(),
        ], $attributes));
    }

    /**
     * The fault exactly as it was reported: read the article, add the picture,
     * read it again.
     */
    public function test_a_picture_added_after_publishing_appears_at_once(): void
    {
        $article = $this->publishedArticle('news', ['featured_image_url' => null]);

        $this->getJson("/api/v1/news/{$article->slug}")
            ->assertOk()
            ->assertJsonPath('data.featured_image_url', null);

        $article->update([
            'featured_image_url' => 'https://api-beta.techplay.gg/storage/articles/late.jpg',
            'featured_image_alt' => 'Added after publishing',
        ]);

        $this->getJson("/api/v1/news/{$article->slug}")
            ->assertOk()
            ->assertJsonPath('data.featured_image_url', 'https://api-beta.techplay.gg/storage/articles/late.jpg')
            ->assertJsonPath('data.featured_image_alt', 'Added after publishing');
    }

    /**
     * The same for a headline, and for reviews — the other section whose key had
     * drifted.
     */
    public function test_an_edited_review_serves_the_edit(): void
    {
        $article = $this->publishedArticle('reviews', ['title' => 'Before']);

        $this->getJson("/api/v1/reviews/{$article->slug}")
            ->assertOk()
            ->assertJsonPath('data.title', 'Before');

        $article->update(['title' => 'After']);

        $this->getJson("/api/v1/reviews/{$article->slug}")
            ->assertOk()
            ->assertJsonPath('data.title', 'After');
    }

    /**
     * A new article has to show up in the listing, not an hour later.
     *
     * The old invalidation cleared three pages of one key shape; this covers the
     * plain case that it was aiming at and missing.
     */
    public function test_a_new_article_appears_in_the_listing(): void
    {
        $this->publishedArticle('news', ['title' => 'First']);

        $this->getJson('/api/v1/news')->assertOk();

        $this->publishedArticle('news', ['title' => 'Second']);

        $this->getJson('/api/v1/news')
            ->assertOk()
            ->assertSee('Second');
    }

    /**
     * Deleting has to take it out of the listing too — the case where a stale
     * cache does not merely look old but shows something that no longer exists.
     */
    public function test_a_deleted_article_leaves_the_listing(): void
    {
        $article = $this->publishedArticle('news', ['title' => 'Retracted']);

        $this->getJson('/api/v1/news')->assertOk()->assertSee('Retracted');

        $article->delete();

        $this->getJson('/api/v1/news')
            ->assertOk()
            ->assertDontSee('Retracted');
    }

    /**
     * A listing filtered by a search term is a different key from the plain
     * one, and it has to go at the same moment. Every listing key carries its
     * section's generation, so publishing retires all of them at once without
     * needing to know what they were.
     *
     * Asked for through CacheService rather than spelled out here: a key
     * written by hand in a test is how a stale one once reported green.
     */
    public function test_publishing_retires_every_listing_of_the_section(): void
    {
        $plain = fn () => CacheService::listingKey('news', 'v5.page_1.cat_'.md5('all').'.search_'.md5(''));
        $searched = fn () => CacheService::listingKey('news', 'v5.page_1.cat_'.md5('all').'.search_'.md5('quakecon'));
        $elsewhere = CacheService::listingKey('tech', 'v5.page_1.cat_'.md5('all'));

        [$before, $beforeSearch] = [$plain(), $searched()];

        $this->publishedArticle('news', ['title' => 'Quakecon closing night']);

        $this->assertNotSame($before, $plain(), 'the news listing kept its key through a publish');
        $this->assertNotSame($beforeSearch, $searched(), 'a search-filtered listing kept its key through a publish');
        $this->assertSame($elsewhere, CacheService::listingKey('tech', 'v5.page_1.cat_'.md5('all')), 'publishing news retired the tech listings too');
    }

    /**
     * There is no list for a key to fall out of. The register this replaced
     * kept the last 500 and forgot the rest, so the 501st variant left a real
     * page serving its old contents for an hour after a publish.
     */
    public function test_no_number_of_variants_outlives_a_publish(): void
    {
        $old = [];

        for ($i = 1; $i <= 600; $i++) {
            $old[$i] = CacheService::listingKey('news', "v5.page_{$i}");
            Cache::put($old[$i], 'the list as it was', 3600);
        }

        CacheService::forgetListings('news');

        foreach ($old as $i => $key) {
            $this->assertNotSame($key, CacheService::listingKey('news', "v5.page_{$i}"));
        }
    }

    /**
     * The page number and the filter are cut to size before they reach a key,
     * and the query reads the same values the key was built from.
     */
    public function test_a_listing_is_asked_for_in_bounded_terms(): void
    {
        $this->publishedArticle('news', ['title' => 'Only story']);

        $this->getJson('/api/v1/news?page=abc')->assertOk()->assertSee('Only story');
        $this->getJson('/api/v1/news?page=-4')->assertOk()->assertSee('Only story');
        $this->getJson('/api/v1/news?category[]=x&search[]=y')->assertOk();
        $this->getJson('/api/v1/news?page=999999')->assertOk()->assertJsonPath('meta.current_page', CacheService::DEEPEST_PAGE);
    }

    /**
     * The guard that would have caught the original fault before a reader did:
     * whatever key a section writes, that is the key its invalidation clears.
     */
    public function test_every_section_clears_the_key_it_writes(): void
    {
        foreach (CacheService::ARTICLE_TYPES as $type) {
            $key = CacheService::articleShowKey($type, 'some-slug');

            Cache::put($key, 'stale', 60);
            CacheService::forgetArticle('some-slug');

            $this->assertFalse(
                Cache::has($key),
                "{$type} writes {$key} but its invalidation does not clear it",
            );
        }
    }
}
