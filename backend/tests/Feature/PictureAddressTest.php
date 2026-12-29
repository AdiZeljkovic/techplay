<?php

namespace Tests\Feature;

use App\Models\Article;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A picture's address does not depend on who asked for it.
 *
 * It was built with asset(), which takes the host of the request. The answer is
 * then cached for everybody, so one question asked over the server's inside
 * address (127.0.0.1) left the front page with pictures no reader could open.
 */
class PictureAddressTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_front_page_keeps_the_public_address_whoever_asks_first(): void
    {
        $category = Category::firstOrCreate(['slug' => 'news-gaming'], ['name' => 'Gaming', 'type' => 'news']);

        Article::create([
            'title' => 'With a picture', 'slug' => 'with-a-picture', 'status' => 'published',
            'published_at' => now()->subHour(), 'category_id' => $category->id,
            'author_id' => User::factory()->create()->id, 'content' => '<p>Body.</p>',
            'featured_image_url' => 'articles/art.jpg',
        ]);

        $right = rtrim((string) config('app.url'), '/').'/storage/articles/art.jpg';

        // The first one fills the cache, the second one reads it.
        foreach (['http://10.0.0.9:8000', 'http://reader.example'] as $host) {
            $this->getJson("{$host}/api/v1/home")
                ->assertOk()
                ->assertJsonPath('data.latest_global.0.featured_image_url', $right);
        }
    }
}
