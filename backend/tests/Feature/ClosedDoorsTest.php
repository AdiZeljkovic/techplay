<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\V1\GameController;
use App\Models\Article;
use App\Models\Category;
use App\Models\Comment;
use App\Models\Game;
use App\Models\Giveaway;
use App\Models\Guide;
use App\Models\Redirect;
use App\Models\User;
use App\Notifications\ResetPasswordNotification;
use App\Notifications\VerifyEmailNotification;
use App\Services\ImageOptimizer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * The smaller findings of the review of 30 Dec 2026, one test each.
 *
 * None of these was being used against the site. Each is a place where the
 * code believed something it had not checked — that a date is a date, that a
 * reply belongs to the page it was posted on, that an ordering is one of ours.
 */
class ClosedDoorsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Cache::flush();
    }

    private function article(): Article
    {
        $category = Category::firstOrCreate(['slug' => 'news-doors'], ['name' => 'News', 'type' => 'news']);

        return Article::factory()->create([
            'category_id' => $category->id,
            'author_id' => User::factory()->create()->id,
            'status' => 'published',
            'published_at' => now()->subMinute(),
        ]);
    }

    private function guide(string $status): Guide
    {
        return Guide::create([
            'title' => 'How to do the thing',
            'slug' => 'how-to-do-the-thing-'.$status,
            'excerpt' => 'x',
            'content' => 'y',
            'difficulty' => 'beginner',
            'status' => $status,
            'published_at' => $status === 'published' ? now()->subMinute() : null,
            'author_id' => User::factory()->create()->id,
        ]);
    }

    public function test_health_gives_its_verdict_to_everybody_and_its_numbers_to_us(): void
    {
        config(['services.internal.token' => 'only-the-site-knows-this']);

        $public = $this->getJson('/api/v1/system/health');
        $this->assertContains($public->json('status'), ['ok', 'degraded']);
        $this->assertNull($public->json('checks'), 'Queue depth and exception text were open to anybody.');

        $this->getJson('/api/v1/system/health', ['X-Internal-Token' => 'only-the-site-knows-this'])
            ->assertJsonStructure(['status', 'checks' => ['database', 'queue', 'scheduler']]);
    }

    public function test_a_deleted_account_keeps_no_password(): void
    {
        $user = User::factory()->create(['password' => 'tajna-lozinka']);

        $this->actingAs($user)->deleteJson('/api/v1/user/account', ['current_password' => 'tajna-lozinka'])->assertOk();

        $after = $user->fresh();

        $this->assertFalse(Hash::check('tajna-lozinka', $after->password), 'The row of a deleted account still held the hash of its real password.');
        $this->assertNull($after->email_verified_at);
    }

    public function test_a_vote_is_for_a_guide_a_reader_can_see(): void
    {
        $reader = User::factory()->create();

        $this->actingAs($reader)->postJson('/api/v1/guides/'.$this->guide('draft')->slug.'/vote', ['is_helpful' => true])->assertNotFound();
        $this->actingAs($reader)->postJson('/api/v1/guides/'.$this->guide('published')->slug.'/vote', ['is_helpful' => true])->assertOk();
    }

    public function test_a_reply_belongs_to_the_page_it_was_posted_on(): void
    {
        $here = $this->article();
        $elsewhere = $this->article();

        $parent = Comment::forceCreate([
            'user_id' => User::factory()->create()->id,
            'commentable_type' => Article::class,
            'commentable_id' => $elsewhere->id,
            'content' => 'A comment on the other article.',
            'status' => 'approved',
        ]);

        $this->actingAs(User::factory()->create())->postJson('/api/v1/comments', [
            'commentable_id' => $here->id,
            'commentable_type' => 'article',
            'content' => 'A reply hung under a thread on a different page.',
            'parent_id' => $parent->id,
        ])->assertStatus(422);

        $this->assertSame(1, Comment::count());
    }

    public function test_a_guides_steps_are_cleaned_like_its_body(): void
    {
        $guide = $this->guide('draft');
        $guide->update(['steps' => [
            ['title' => 'Open it', 'description' => '<p>Click <strong>Play</strong>.</p><img src="x" onerror="alert(1)"><script>alert(2)</script>', 'image' => null],
        ]]);

        $text = $guide->fresh()->steps[0]['description'];

        $this->assertStringContainsString('<strong>Play</strong>', $text);
        $this->assertStringNotContainsString('onerror', $text);
        $this->assertStringNotContainsString('<script', $text);
    }

    public function test_a_giveaways_description_is_cleaned_too(): void
    {
        $giveaway = new Giveaway;
        $giveaway->description = '<p>Three keys.</p><script>alert(1)</script>';

        $this->assertStringContainsString('Three keys.', $giveaway->description);
        $this->assertStringNotContainsString('<script', $giveaway->description);
    }

    public function test_a_date_that_is_not_one_is_refused_politely(): void
    {
        $this->getJson('/api/v1/calendar/day/2027-02-31')->assertStatus(422);
        $this->getJson('/api/v1/calendar/day/2027-02-28')->assertOk();
    }

    public function test_the_games_list_takes_only_what_it_knows(): void
    {
        foreach (range(1, 3) as $n) {
            Game::create(['slug' => 'game-'.$n, 'name' => 'Game '.$n, 'rating' => 6 + $n, 'ratings_count' => 40]);
        }

        // An array where a word was expected was a 500.
        $this->getJson('/api/v1/games?search[]=x&genres[]=y&series[]=z')->assertOk();

        // A made-up ordering is the default one, not a list of its own.
        $default = $this->getJson('/api/v1/games')->assertOk()->json('results.*.slug');
        $this->assertSame($default, $this->getJson('/api/v1/games?ordering=whatever')->assertOk()->json('results.*.slug'));
        $this->assertSame('game-3', $default[0]);

        // The next link carries what the list reads and nothing else.
        $next = $this->getJson('/api/v1/games?page_size=10&genres=&utm_source=somewhere&ordering=name')->json('next');
        $this->assertNull($next);

        foreach (range(4, 14) as $n) {
            Game::create(['slug' => 'game-'.$n, 'name' => 'Game '.$n]);
        }
        Cache::flush();

        $next = $this->getJson('/api/v1/games?page_size=10&utm_source=somewhere&ordering=name')->json('next');
        $this->assertStringContainsString('ordering=name', $next);
        $this->assertStringContainsString('page=2', $next);
        $this->assertStringNotContainsString('utm_source', $next);
    }

    /**
     * The index is only used if the ORDER BY says exactly what the index says,
     * and nothing reports it when they differ: the list just goes back to
     * reading every game. SQLite cannot show which index was used, so the
     * strings are compared instead.
     */
    public function test_top_rated_is_ordered_by_exactly_what_its_index_holds(): void
    {
        $migration = require database_path('migrations/2026_12_30_100000_top_rated_gets_an_index_it_can_use.php');
        $constants = new \ReflectionClass(GameController::class);

        $this->assertSame(GameController::WEIGHED, $migration::WEIGHED);

        $trust = $constants->getConstant('TRUST');
        $average = $constants->getConstant('AVERAGE');

        $this->assertStringContainsString('+ '.($trust * $average).')', GameController::WEIGHED);
        $this->assertStringContainsString('(ratings_count + '.$trust.')', GameController::WEIGHED);
        $this->assertStringContainsString($migration::DEMOTE, file_get_contents(app_path('Http/Controllers/Api/V1/GameController.php')));
    }

    public function test_the_mail_somebody_is_waiting_for_does_not_queue_behind_the_catalogue(): void
    {
        $this->assertSame(['mail' => 'urgent'], (new VerifyEmailNotification)->viaQueues());
        $this->assertSame(['mail' => 'urgent'], (new ResetPasswordNotification('token'))->viaQueues());

        $this->assertStringContainsString('--queue=live,urgent', file_get_contents(base_path('../deployment/supervisor-worker.conf')));
    }

    public function test_a_redirect_is_plain_addresses_or_it_is_not_saved(): void
    {
        $this->assertTrue(Redirect::plain('/old-page', '/new-page'));
        $this->assertTrue(Redirect::plain('old/page-2_x.html', 'https://example.com/a/b?x=1'));

        // Each of these is something the site's router would read as a pattern, and a pattern it cannot parse stops the build.
        foreach (['/a+b', '/a(b)', '/:slug', '/a*', '/a b', '/a{2}'] as $source) {
            $this->assertFalse(Redirect::plain($source, '/x'), $source);
        }

        foreach (['/x/:id', '/x(1)', '/x?to=a+b', 'http://example.com/x', 'https://example.com/a:b', 'javascript:alert(1)'] as $target) {
            $this->assertFalse(Redirect::plain('/a', $target), $target);
        }
    }

    public function test_a_picture_too_large_to_hold_in_memory_is_kept_as_it_came(): void
    {
        Storage::fake('public');
        Log::spy();

        // Only a header that claims 6000 x 4000: the size is read from it, and nothing must go on to open the rest.
        Storage::disk('public')->put('articles/huge.png', "\x89PNG\r\n\x1a\n".pack('N', 13).'IHDR'.pack('NN', 6000, 4000)."\x08\x02\x00\x00\x00".pack('N', 0));

        $this->assertSame('articles/huge.png', app(ImageOptimizer::class)->optimize('articles/huge.png'));
        $this->assertSame(['articles/huge.png'], Storage::disk('public')->allFiles());
        Log::shouldHaveReceived('warning')->once();
    }
}
