<?php

namespace Tests\Feature;

use App\Models\Comment;
use App\Models\Game;
use App\Models\GameRating;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A player's review can be answered, on the page it has to itself.
 */
class RatingCommentsTest extends TestCase
{
    use RefreshDatabase;

    private function review(User $writer, bool $draft = false): GameRating
    {
        $game = Game::create(['name' => 'Answered', 'slug' => 'answered']);

        return GameRating::create([
            'user_id' => $writer->id, 'game_id' => $game->id, 'game_slug' => 'answered', 'rating' => 4, 'review' => 'Worth it.', 'is_draft' => $draft,
        ]);
    }

    /** Past the first three, which wait for an editor. */
    private function regular(): User
    {
        $user = User::factory()->create();
        $other = User::factory()->create();

        foreach (range(1, 3) as $n) {
            $c = Comment::create(['user_id' => $user->id, 'commentable_type' => User::class, 'commentable_id' => $other->id, 'content' => "Earlier {$n}", 'status' => 'approved']);
            $c->forceFill(['created_at' => now()->subDay()])->saveQuietly();
        }

        return $user;
    }

    public function test_a_reply_is_stored_listed_and_told_to_the_writer(): void
    {
        $writer = User::factory()->create(['username' => 'writer']);
        $review = $this->review($writer);
        $reader = $this->regular();

        $this->actingAs($reader)->postJson('/api/v1/comments', [
            'content' => 'I thought the same about the ending.', 'commentable_type' => 'rating', 'commentable_id' => $review->id,
        ])->assertStatus(201)->assertJsonPath('status', 'approved');

        $this->getJson("/api/v1/comments/rating/{$review->id}")->assertOk()->assertJsonCount(1, 'data');

        $note = $writer->notifications()->first();
        $this->assertSame('/profile/writer/review/answered', $note->data['link']);
        $this->assertStringContainsString('commented on your review', $note->data['title']);
    }

    public function test_a_draft_cannot_be_answered(): void
    {
        $review = $this->review(User::factory()->create(), draft: true);

        $this->actingAs(User::factory()->create())->postJson('/api/v1/comments', [
            'content' => 'How did you see this?', 'commentable_type' => 'rating', 'commentable_id' => $review->id,
        ])->assertStatus(404);
    }
}
