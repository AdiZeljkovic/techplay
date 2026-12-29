<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\User;
use App\Models\UserGame;
use App\Services\GameRecommendationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class GameRecommendationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    private function game(array $attrs = []): Game
    {
        static $n = 0;
        $n++;

        return Game::create(array_merge([
            'slug' => 'rec-game-'.$n,
            'name' => 'Rec Game '.$n,
            'released' => '2018-01-01',
            'genres' => ['Action'],
            'rating' => 8.4,
            // Well voted, so a test about something else is not about votes.
            'ratings_count' => 100000,
            'cover_url' => 'https://example.com/'.$n.'.jpg',
        ], $attrs));
    }

    private function own(User $user, Game $game, string $status = 'completed', bool $favorite = false): void
    {
        UserGame::create([
            'user_id' => $user->id, 'game_id' => $game->id,
            'status' => $status, 'is_favorite' => $favorite,
        ]);
    }

    public function test_recommendations_follow_the_genres_the_player_actually_finishes(): void
    {
        $user = User::factory()->create();

        // A shelf full of finished RPGs.
        foreach (range(1, 4) as $_) {
            $this->own($user, $this->game(['genres' => ['Role-playing (RPG)']]), 'completed');
        }

        $rpg = $this->game(['name' => 'Unowned RPG', 'genres' => ['Role-playing (RPG)'], 'rating' => 8.8]);
        $sport = $this->game(['name' => 'Unowned Sports', 'genres' => ['Sports'], 'rating' => 8.8]);

        $picks = collect(app(GameRecommendationService::class)->recommend($user));
        $names = $picks->pluck('name');

        $this->assertTrue($names->contains('Unowned RPG'));
        $this->assertGreaterThan(
            $picks->firstWhere('name', 'Unowned Sports')['match_score'] ?? 0,
            $picks->firstWhere('name', 'Unowned RPG')['match_score'],
            'the genre you finish outscores the one you never touch'
        );
        $this->assertNotNull($rpg);
        $this->assertNotNull($sport);
    }

    public function test_a_game_you_already_have_is_never_recommended(): void
    {
        $user = User::factory()->create();
        $owned = $this->game(['name' => 'Already Mine', 'genres' => ['Action']]);
        $this->own($user, $owned, 'backlog');
        $this->game(['name' => 'Fresh Blood', 'genres' => ['Action']]);

        $names = collect(app(GameRecommendationService::class)->recommend($user))->pluck('name');

        $this->assertFalse($names->contains('Already Mine'));
        $this->assertTrue($names->contains('Fresh Blood'));
    }

    public function test_each_part_of_the_shelf_is_dealt_only_when_it_is_asked_for(): void
    {
        $user = User::factory()->create();
        $this->own($user, $this->game(['name' => 'Waiting', 'genres' => ['Action']]), 'backlog');
        $this->own($user, $this->game(['name' => 'Finished', 'genres' => ['Action']]), 'completed');
        $this->own($user, $this->game(['name' => 'Running', 'genres' => ['Action']]), 'playing');

        $dealt = fn (bool $backlog, bool $played) => collect(app(GameRecommendationService::class)
            ->recommend($user, ['exclude_backlog' => ! $backlog, 'exclude_played' => ! $played]))->pluck('name')->sort()->values()->all();

        $this->assertSame([], $dealt(false, false));
        $this->assertSame(['Waiting'], $dealt(true, false));
        $this->assertSame(['Finished'], $dealt(false, true));
        $this->assertSame(['Finished', 'Waiting'], $dealt(true, true), 'a game already being played is never dealt');
    }

    public function test_the_match_score_is_the_sum_of_its_published_breakdown(): void
    {
        $user = User::factory()->create();
        $this->own($user, $this->game(['genres' => ['Adventure']]), 'completed');
        $this->game(['name' => 'Scored', 'genres' => ['Adventure'], 'rating' => 9.2]);

        $pick = collect(app(GameRecommendationService::class)->recommend($user))->firstWhere('name', 'Scored');

        $this->assertNotNull($pick);
        $sum = collect($pick['breakdown'])->sum('value');
        $max = collect($pick['breakdown'])->sum('max');

        $this->assertSame(100, $max, 'the weights add up to a real total');
        // Rounding per component allows a point of drift; the shape must hold.
        $this->assertEqualsWithDelta($pick['match_score'], round($sum / $max * 100), 2);
        $this->assertNotEmpty($pick['reasons']);
    }

    public function test_quality_reads_the_rating_out_of_ten(): void
    {
        $user = User::factory()->create();
        $this->own($user, $this->game(), 'completed');
        foreach (['Poor' => 5.2, 'Fair' => 7.0, 'Great' => 9.0, 'Perfect' => 10] as $name => $rating) {
            $this->game(['name' => $name, 'rating' => $rating]);
        }

        $picks = collect(app(GameRecommendationService::class)->recommend($user))->keyBy('name');
        $points = fn (string $name) => collect($picks[$name]['breakdown'])->firstWhere('key', 'quality')['value'];

        $this->assertFalse($picks->has('Poor'), 'half marks is not worth a backlog');
        $this->assertSame([5, 14, 18], [$points('Fair'), $points('Great'), $points('Perfect')]);
        $this->assertNotContains('Rated highly by players', $picks['Fair']['reasons']);
        $this->assertContains('Rated highly by players', $picks['Great']['reasons']);
    }

    public function test_a_few_votes_count_for_less_than_many(): void
    {
        $user = User::factory()->create();
        $this->own($user, $this->game(), 'completed');
        $this->game(['name' => 'Loved By Five', 'rating' => 9.8, 'ratings_count' => 5]);
        $this->game(['name' => 'Loved By Many', 'rating' => 9.0, 'ratings_count' => 400]);
        $this->game(['name' => 'Nobody Counted', 'rating' => 9.9, 'ratings_count' => 0]);

        $picks = collect(app(GameRecommendationService::class)->recommend($user))->keyBy('name');
        $points = fn (string $name) => collect($picks[$name]['breakdown'])->firstWhere('key', 'quality')['value'];

        $this->assertSame('Loved By Many', $picks->keys()->first());
        $this->assertGreaterThan($points('Loved By Five'), $points('Loved By Many'));
        $this->assertGreaterThan($points('Nobody Counted'), $points('Loved By Five'));
        $this->assertNotContains('Rated highly by players', $picks['Loved By Five']['reasons']);
        $this->assertSame(9.8, $picks['Loved By Five']['rating'], 'the card still prints the real rating');
    }

    public function test_players_with_the_same_shelf_pull_a_game_up(): void
    {
        $user = User::factory()->create();

        $shared = collect(range(1, 3))->map(fn () => $this->game(['genres' => ['Puzzle']]));
        foreach ($shared as $game) {
            $this->own($user, $game, 'playing');
        }

        // A game only peers own, in a genre the user has never touched.
        $peerPick = $this->game(['name' => 'Peer Favourite', 'genres' => ['Simulation'], 'rating' => 7.2]);

        foreach (range(1, 5) as $_) {
            $peer = User::factory()->create();
            foreach ($shared as $game) {
                $this->own($peer, $game, 'playing');
            }
            $this->own($peer, $peerPick, 'playing');
        }

        $pick = collect(app(GameRecommendationService::class)->recommend($user))->firstWhere('name', 'Peer Favourite');

        $this->assertNotNull($pick, 'a peer favourite reaches the list even outside your genres');
        $this->assertGreaterThan(0, collect($pick['breakdown'])->firstWhere('key', 'peers')['value']);
        $this->assertTrue(
            collect($pick['reasons'])->contains(fn (string $r) => str_contains($r, 'your taste')),
            'and the card says why'
        );
    }

    public function test_a_genre_filter_is_honoured_strictly(): void
    {
        $user = User::factory()->create();
        $this->own($user, $this->game(['genres' => ['Action']]), 'completed');

        $this->game(['name' => 'Strategy Pick', 'genres' => ['Strategy / tactics'], 'rating' => 9.0]);
        $this->game(['name' => 'Action Pick', 'genres' => ['Action'], 'rating' => 9.8]);

        $names = collect(app(GameRecommendationService::class)->recommend($user, ['genres' => ['Strategy / tactics']]))
            ->pluck('name');

        $this->assertTrue($names->contains('Strategy Pick'));
        $this->assertFalse($names->contains('Action Pick'), 'a filter that leaks is not a filter');
    }

    public function test_the_summary_reads_the_shelf_and_scores_its_health(): void
    {
        $user = User::factory()->create();

        foreach (range(1, 3) as $_) {
            $this->own($user, $this->game(['genres' => ['Action']]), 'completed');
        }
        $this->own($user, $this->game(['genres' => ['Action']]), 'backlog');

        $summary = app(GameRecommendationService::class)->summary($user);

        $this->assertSame(4, $summary['library']);
        $this->assertSame(1, $summary['backlog']);
        $this->assertSame(3, $summary['completed']);
        $this->assertSame(75, $summary['completion_rate']);
        $this->assertSame(['Action'], $summary['top_genres']);
        $this->assertGreaterThan(60, $summary['health']);
        $this->assertStringContainsString('progress', $summary['health_note']);
    }

    public function test_an_empty_shelf_says_so_instead_of_pretending(): void
    {
        $user = User::factory()->create();

        $summary = app(GameRecommendationService::class)->summary($user);

        $this->assertSame(0, $summary['library']);
        $this->assertSame([], $summary['top_genres']);
        $this->assertStringContainsString('Add a few games', $summary['health_note']);
    }

    public function test_a_visitor_is_shown_known_games_and_never_told_a_match(): void
    {
        $known = ['ratings_count' => 50, 'rating' => 9.1];
        $this->game(['name' => 'Well Known', ...$known]);
        $this->game(['name' => 'Known RPG', ...$known, 'rating' => 8.4, 'genres' => ['Role-playing (RPG)']]);
        $this->game(['name' => 'Barely Voted', ...$known, 'ratings_count' => 2]);
        $this->game(['name' => 'Disliked', ...$known, 'rating' => 6.0]);
        $this->game(['name' => 'Not Out Yet', ...$known, 'released' => now()->addMonth()->toDateString()]);
        $this->game(['name' => 'Just An Add-on', ...$known, 'genres' => ['Action', 'Add-on']]);

        // Written by the popularity import, so it is not fillable.
        Game::query()->update(['popularity' => 9000]);

        $data = $this->getJson('/api/v1/backlog/deck')->assertOk()->json('data');
        $deck = $data['cards'];

        $this->assertSame(['Well Known', 'Known RPG'], array_column($deck, 'name'));
        $this->assertArrayNotHasKey('match_score', $deck[0]);

        $this->assertSame(100, array_sum($data['weights']));
    }

    public function test_the_endpoint_returns_the_page_in_one_call(): void
    {
        $user = User::factory()->create();
        $this->own($user, $this->game(['genres' => ['Action']]), 'completed');
        $this->game(['name' => 'Suggested', 'genres' => ['Action'], 'rating' => 9.4]);

        $data = $this->actingAs($user)->getJson('/api/v1/backlog/recommendations')->assertOk()->json('data');

        $this->assertArrayHasKey('summary', $data);
        $this->assertArrayHasKey('genres', $data);
        $this->assertArrayHasKey('weights', $data);
        $this->assertNotEmpty($data['recommendations']);
        $this->assertSame('Suggested', $data['recommendations'][0]['name']);
    }
}
