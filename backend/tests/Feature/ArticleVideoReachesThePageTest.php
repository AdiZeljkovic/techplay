<?php

namespace Tests\Feature;

use App\Models\Article;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * The admin offers a video on every article, so every section has to send it. Reviews go through a resource of their own, which
 * did not, and the page drew no button because it was told there was no video.
 */
class ArticleVideoReachesThePageTest extends TestCase
{
    use RefreshDatabase;

    #[DataProvider('sections')]
    public function test_the_video_is_in_the_answer(string $type): void
    {
        $category = Category::create(['name' => ucfirst($type), 'slug' => $type.'-video-test', 'type' => $type]);
        $make = fn (?string $video) => Article::factory()->create([
            'category_id' => $category->id,
            'author_id' => User::factory()->create()->id,
            'status' => 'published',
            'published_at' => now()->subMinute(),
            'featured_video_url' => $video,
        ])->slug;

        $this->getJson("/api/v1/{$type}/".$make('https://www.youtube.com/watch?v=Qeq1RjPZFy0'))
            ->assertOk()
            ->assertJsonPath('data.featured_video_url', 'https://www.youtube.com/watch?v=Qeq1RjPZFy0');

        $this->getJson("/api/v1/{$type}/".$make(null))
            ->assertOk()
            ->assertJsonPath('data.featured_video_url', null);
    }

    public static function sections(): array
    {
        return ['news' => ['news'], 'reviews' => ['reviews'], 'hardware' => ['tech']];
    }
}
