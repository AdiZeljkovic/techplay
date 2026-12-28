<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\GameList;
use App\Models\GameListItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The editor saves a list as one board: which games, in what order, with what
 * said under them. One request, so a save is never half a save.
 */
class ListBoardSaveTest extends TestCase
{
    use RefreshDatabase;

    private User $author;

    protected function setUp(): void
    {
        parent::setUp();
        $this->author = User::factory()->create(['username' => 'boarder']);
    }

    private function game(string $slug): Game
    {
        return Game::create([
            'slug' => $slug,
            'name' => ucfirst($slug),
            'released' => '2020-01-01',
            'genres' => ['Action'],
            'platforms' => ['PC'],
            'tags' => [],
        ]);
    }

    private function board(string $type = 'custom'): GameList
    {
        return GameList::create([
            'user_id' => $this->author->id,
            'name' => 'A board',
            'slug' => 'a-board',
            'list_type' => $type,
            'is_public' => true,
        ]);
    }

    private function save(GameList $list, array $items)
    {
        return $this->actingAs($this->author)->putJson("/api/v1/game-lists/{$list->id}/items", ['items' => $items]);
    }

    public function test_the_board_is_saved_in_the_order_it_was_sent(): void
    {
        $list = $this->board();
        foreach (['alpha', 'bravo', 'charlie'] as $slug) {
            $this->game($slug);
        }

        $this->save($list, [['slug' => 'charlie', 'note' => 'Still the best'], ['slug' => 'alpha'], ['slug' => 'bravo']])
            ->assertOk()
            ->assertJsonPath('data.items.0.game.slug', 'charlie')
            ->assertJsonPath('data.items.0.note', 'Still the best')
            ->assertJsonPath('data.items.2.game.slug', 'bravo');

        // What is not sent is off the list; what stays moves.
        $this->save($list, [['slug' => 'bravo'], ['slug' => 'charlie']])
            ->assertOk()
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.items.0.game.slug', 'bravo');
    }

    public function test_a_game_that_stays_keeps_its_score(): void
    {
        $list = $this->board();
        $item = GameListItem::create(['game_list_id' => $list->id, 'game_id' => $this->game('alpha')->id, 'position' => 1, 'score' => 9.5]);

        $this->save($list, [['slug' => 'alpha', 'note' => 'Yes']])->assertOk();

        $this->assertSame('9.5', (string) $item->fresh()->score);
    }

    public function test_tiers_are_kept_on_a_tier_list_only(): void
    {
        $this->game('alpha');

        $list = $this->board('tier');
        $this->save($list, [['slug' => 'alpha', 'tier' => 'S']])->assertOk()->assertJsonPath('data.items.0.tier', 'S');

        $list->update(['list_type' => 'top10']);
        $this->save($list, [['slug' => 'alpha', 'tier' => 'B']])->assertOk()->assertJsonPath('data.items.0.tier', 'S');
    }

    public function test_a_top_ten_holds_ten(): void
    {
        $list = $this->board('top10');
        $items = collect(range(1, 11))->map(fn ($i) => ['slug' => $this->game("game-{$i}")->slug])->all();

        $this->save($list, $items)->assertStatus(422);
        $this->assertSame(0, $list->items()->count());
    }

    public function test_only_the_author_saves_it(): void
    {
        $list = $this->board();

        $this->actingAs(User::factory()->create())
            ->putJson("/api/v1/game-lists/{$list->id}/items", ['items' => []])
            ->assertNotFound();
    }
}
