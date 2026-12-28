<?php

namespace Tests\Feature;

use App\Models\Article;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A section's first page holds 17 stories, five on top and three rows of
 * four, and every page after it 12. The two sizes must meet without a story
 * falling between them.
 */
class SectionPagesTest extends TestCase
{
    use RefreshDatabase;

    private function publish(int $count): void
    {
        $category = Category::create(['name' => 'News', 'slug' => 'news-'.uniqid(), 'type' => 'news']);
        $author = User::factory()->create();

        for ($i = 0; $i < $count; $i++) {
            Article::factory()->create([
                'category_id' => $category->id,
                'author_id' => $author->id,
                'status' => 'published',
                'published_at' => now()->subDays($i + 1),
            ]);
        }
    }

    public function test_every_story_is_on_exactly_one_page(): void
    {
        $this->publish(31);

        $seen = [];
        foreach ([1 => [17, 1, 17], 2 => [12, 18, 29], 3 => [2, 30, 31]] as $page => [$count, $from, $to]) {
            $body = $this->getJson("/api/v1/news?page={$page}")->assertOk()->json();

            $this->assertCount($count, $body['data']);
            $this->assertSame(3, $body['meta']['last_page']);
            $this->assertSame(31, $body['meta']['total']);
            $this->assertSame([$from, $to], [$body['meta']['from'], $body['meta']['to']]);
            $seen = [...$seen, ...array_column($body['data'], 'slug')];
        }

        $this->assertSame(
            Article::query()->latest('published_at')->pluck('slug')->all(),
            $seen,
        );
    }

    public function test_the_last_page_is_never_an_empty_one(): void
    {
        $this->publish(17);
        $this->assertSame(1, $this->getJson('/api/v1/news')->json('meta.last_page'));

        $this->publish(12);
        // The first answer is cached for the page it was asked for.
        $this->assertSame(2, $this->getJson('/api/v1/news?page=2')->json('meta.last_page'));
    }
}
