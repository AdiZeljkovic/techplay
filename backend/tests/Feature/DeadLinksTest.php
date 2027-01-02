<?php

namespace Tests\Feature;

use App\Filament\Resources\BrokenLinkResource\Pages\ListBrokenLinks;
use App\Jobs\ScanLinks;
use App\Models\Article;
use App\Models\BrokenLink;
use App\Models\Category;
use App\Models\User;
use App\Services\LinkChecker;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/** A list of broken links is read only while everything on it is broken. */
class DeadLinksTest extends TestCase
{
    use RefreshDatabase;

    private function story(string $slug, string $content): Article
    {
        $category = Category::firstOrCreate(['slug' => 'news'], ['name' => 'News', 'type' => 'news']);

        return Article::create([
            'title' => 'A story with links', 'slug' => $slug, 'status' => 'published', 'published_at' => now()->subMonth(),
            'content' => $content, 'category_id' => $category->id, 'author_id' => User::factory()->create()->id,
        ]);
    }

    public function test_a_page_that_only_refuses_the_short_question_is_not_gone(): void
    {
        Http::fake(fn ($request) => Http::response('', $request->method() === 'HEAD' || str_contains($request->url(), 'gone') ? 404 : 200));

        $this->assertTrue(app(LinkChecker::class)->check('https://there.example/page')['ok']);
        $this->assertSame(404, app(LinkChecker::class)->check('https://gone.example/page')['status_code']);
    }

    public function test_an_address_is_asked_for_as_a_browser_would(): void
    {
        Http::fake();
        // Written past the model: the sanitiser may not be what makes this pass.
        $story = $this->story('a-story-with-links', '<p>x</p>');
        Article::where('id', $story->id)->toBase()->update(['content' => '<p><a href="https://shop.example/?a=1&amp;b=2">shop</a> '
            .'<a href="https://t.co/abc&quot;&gt;https://t.co/abc&lt;/a&gt;">half an embed</a></p>']);

        $this->artisan('seo:scan-links')->assertSuccessful();

        Http::assertSent(fn ($request): bool => $request->url() === 'https://shop.example/?a=1&b=2');
        Http::assertNotSent(fn ($request): bool => str_contains($request->url(), 't.co'));
    }

    public function test_one_site_that_never_answers_does_not_cost_the_others_theirs(): void
    {
        Http::fake(fn ($request) => str_contains($request->url(), 'silent') ? throw new ConnectionException('timed out') : Http::response());

        $answers = app(LinkChecker::class)->checkMany(['https://silent.example/a', 'https://there.example/b', 'https://there.example/b']);

        $this->assertSame([0, 200], [$answers['https://silent.example/a']['status_code'], $answers['https://there.example/b']['status_code']]);
        $this->assertFalse($answers['https://silent.example/a']['ok']);
    }

    public function test_each_kind_has_its_own_list_and_dead_links_come_first(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        $admin = User::factory()->create();
        $admin->assignRole('Super Admin');
        $this->actingAs($admin->fresh());
        Filament::setCurrentPanel(Filament::getPanel('admin'));
        $story = $this->story('a-story-with-links', '<p>x</p>');
        $link = fn (int $code, bool $fixed = false): BrokenLink => BrokenLink::create([
            'article_id' => $story->id, 'url' => "https://site.example/{$code}".($fixed ? '-fixed' : ''), 'status_code' => $code, 'is_fixed' => $fixed, 'last_checked_at' => now(),
        ]);
        [$gone, $silent, $refused, $fixed] = [$link(404), $link(0), $link(400), $link(404, true)];

        Livewire::test(ListBrokenLinks::class)->loadTable()
            ->assertCanSeeTableRecords([$gone])->assertCanNotSeeTableRecords([$silent, $refused, $fixed])
            ->set('activeTab', 'silent')->assertCanSeeTableRecords([$silent])->assertCanNotSeeTableRecords([$gone, $refused, $fixed])
            ->set('activeTab', 'refused')->assertCanSeeTableRecords([$refused])->assertCanNotSeeTableRecords([$gone, $silent, $fixed])
            ->set('activeTab', 'fixed')->assertCanSeeTableRecords([$fixed])->assertCanNotSeeTableRecords([$gone, $silent, $refused]);

        Queue::fake();
        Livewire::test(ListBrokenLinks::class)->callAction('scan');
        Queue::assertPushed(ScanLinks::class);
    }

    public function test_a_picture_without_a_description_is_not_given_its_file_name(): void
    {
        $story = $this->story('a-story-with-a-picture', '<p><img src="https://techplay.gg/storage/N1KDGnTn1W5L.jpg"></p>');

        $this->assertStringContainsString('alt=""', $story->content);
    }

    public function test_the_links_that_led_nowhere_are_put_right(): void
    {
        $games = $this->story('final-fantasy-doesnt-need-more-action-gameplay', '<p>From <a href="https://techplay.gg/games/final-fantasy-1987">Final Fantasy I</a> to '
            .'<a href="https://techplay.gg/games/final-fantasy-10">Final Fantasy X</a> and <a href="https://techplay.gg/games/final-fantasy-xv">XV</a>.</p>');
        $plan = $this->story('techplaygg-a-local-idea-a-global-gaming-platform', '<p><a href="https://techplay.gg/roadmap"><strong>Q1</strong></a> and '
            .'<a href="https://techplay.gg/roadmap"><strong>Q2</strong></a>, see <a href="https://techplay.gg/news">News</a>.</p>');
        // As older pieces are stored: an ordinary save would rewrite this part.
        $old = '<h2 style="text-align: center;">Plan</h2><p><img src="https://techplay.gg/a.jpg" data-id="a.jpg"></p>';
        Article::where('id', $plan->id)->toBase()->update(['content' => $old.$plan->content]);
        $listed = BrokenLink::create(['article_id' => $games->id, 'url' => 'https://techplay.gg/games/final-fantasy-10', 'status_code' => 404, 'is_fixed' => false]);
        $other = BrokenLink::create(['article_id' => $games->id, 'url' => 'https://gone.example/page', 'status_code' => 404, 'is_fixed' => false]);

        (require database_path('migrations/2027_01_02_200000_links_in_the_text_that_led_nowhere.php'))->up();

        $text = $games->fresh()->content;
        $this->assertStringContainsString('href="https://techplay.gg/games/final-fantasy"', $text);
        $this->assertStringContainsString('href="https://techplay.gg/games/final-fantasy-x"', $text);
        $this->assertStringContainsString('href="https://techplay.gg/games/final-fantasy-xv"', $text);

        $text = $plan->fresh()->content;
        $this->assertStringStartsWith($old, $text);
        $this->assertStringNotContainsString('roadmap', $text);
        $this->assertStringContainsString('<strong>Q1</strong> and <strong>Q2</strong>', $text);
        $this->assertStringContainsString('href="https://techplay.gg/news"', $text);

        // A link is not news: readers are not told that the piece was rewritten.
        $this->assertNull($games->fresh()->content_updated_at);
        $this->assertTrue($listed->fresh()->is_fixed);
        $this->assertFalse($other->fresh()->is_fixed);
    }
}
