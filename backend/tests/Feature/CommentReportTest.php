<?php

namespace Tests\Feature;

use App\Models\Article;
use App\Models\Category;
use App\Models\Comment;
use App\Models\GameList;
use App\Models\GameListComment;
use App\Models\Report;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A reader can report a comment, under an article and under a list.
 *
 * The endpoint took forum threads and posts only, so the places people
 * actually talk had no way to flag anything.
 */
class CommentReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_article_comment_can_be_reported_once(): void
    {
        $category = Category::create(['name' => 'News', 'slug' => 'news-reports', 'type' => 'news']);
        $article = Article::create([
            'title' => 'Reported', 'slug' => 'reported', 'content' => 'Body', 'excerpt' => 'Excerpt', 'status' => 'published',
            'published_at' => now(), 'category_id' => $category->id, 'author_id' => User::factory()->create()->id,
        ]);
        $comment = Comment::create([
            'user_id' => User::factory()->create()->id, 'commentable_type' => Article::class, 'commentable_id' => $article->id,
            'content' => 'Something unkind', 'status' => 'approved',
        ]);

        $payload = ['reportable_type' => 'comment', 'reportable_id' => $comment->id];
        $this->postJson('/api/v1/reports', $payload)->assertStatus(401);

        $this->actingAs(User::factory()->create());
        $this->postJson('/api/v1/reports', $payload)->assertStatus(201);
        $this->postJson('/api/v1/reports', $payload)->assertStatus(409);

        $this->assertSame(1, Report::where('reportable_type', Comment::class)->where('reportable_id', $comment->id)->count());
    }

    public function test_a_list_comment_can_be_reported(): void
    {
        $owner = User::factory()->create();
        $list = GameList::create(['user_id' => $owner->id, 'name' => 'Best of 2026', 'slug' => 'best-of-2026', 'is_public' => true]);
        $comment = GameListComment::create(['game_list_id' => $list->id, 'user_id' => $owner->id, 'body' => 'Mine is better']);

        $this->actingAs(User::factory()->create())
            ->postJson('/api/v1/reports', ['reportable_type' => 'list_comment', 'reportable_id' => $comment->id])
            ->assertStatus(201);

        $this->assertDatabaseHas('reports', ['reportable_type' => GameListComment::class, 'reportable_id' => $comment->id]);
    }

    /** Five a minute means five reports, not five of anything the member did in that minute. */
    public function test_reading_and_voting_do_not_use_up_the_reports(): void
    {
        $user = User::factory()->create();
        $author = User::factory()->create();
        $list = GameList::create(['user_id' => $author->id, 'name' => 'Busy list', 'slug' => 'busy-list', 'is_public' => true]);
        $comment = GameListComment::create(['game_list_id' => $list->id, 'user_id' => $author->id, 'body' => 'Hello']);

        $this->actingAs($user);
        for ($i = 0; $i < 8; $i++) {
            $this->postJson("/api/v1/game-lists/{$list->id}/like");
        }

        $this->postJson('/api/v1/reports', ['reportable_type' => 'list_comment', 'reportable_id' => $comment->id])->assertStatus(201);
    }

    public function test_a_comment_that_is_not_there_cannot_be_reported(): void
    {
        $this->actingAs(User::factory()->create())
            ->postJson('/api/v1/reports', ['reportable_type' => 'comment', 'reportable_id' => 999999])
            ->assertStatus(404);
    }
}
