<?php

namespace Tests\Feature;

use App\Filament\Pages\SeoDesk;
use App\Filament\Resources\NewsResource\Pages\EditNews;
use App\Models\AnalyticsBreakdown;
use App\Models\Article;
use App\Models\Category;
use App\Models\Guide;
use App\Models\User;
use App\Services\OwnLinks;
use App\Services\SeoAudit;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Actions\Testing\TestAction;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/** What the site knows about its pieces together: links both ways, one main piece per phrase, and dates that mean something. */
class SeoDeskTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    /** @var array<string, Category> */
    private array $categories;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->admin = User::factory()->create();
        $this->admin->assignRole('Super Admin');
        $this->actingAs($this->admin->fresh());
        Filament::setCurrentPanel(Filament::getPanel('admin'));

        foreach (['news', 'reviews'] as $type) {
            $root = Category::create(['name' => $type, 'slug' => $type.'-root', 'type' => $type]);
            $this->categories[$type] = Category::create(['name' => $type, 'slug' => $type.'-leaf', 'type' => $type, 'parent_id' => $root->id]);
        }
    }

    private function piece(string $title, array $with = [], string $type = 'news'): Article
    {
        return Article::factory()->create([
            'title' => $title,
            'slug' => str($title)->slug()->toString(),
            'content' => '<p>Five new levels are out today.</p>',
            'category_id' => $this->categories[$type]->id,
            'author_id' => $this->admin->id,
            'status' => 'published',
            'published_at' => now()->subDays(3),
            'is_featured_in_hero' => false,
            ...$with,
        ]);
    }

    private function read(string $path, int $visitors): void
    {
        AnalyticsBreakdown::create(['day' => today()->toDateString(), 'kind' => 'page', 'value' => $path, 'views' => $visitors, 'visitors' => $visitors]);
    }

    public function test_the_date_moves_for_a_new_text_and_for_nothing_else(): void
    {
        $story = $this->piece('Quake gets a campaign');
        $this->assertNull($story->fresh()->content_updated_at);

        $story->update(['content' => '<p>Five new levels are out now.</p>', 'featured_image_url' => 'articles/new.webp', 'is_featured_in_hero' => true]);
        $this->assertNull($story->fresh()->content_updated_at, 'a word, a cover and a pin');

        $story->update(['content' => OwnLinks::place($story->content, 'A rather long headline of another piece that we wrote earlier', '/news/x')]);
        $this->assertNull($story->fresh()->content_updated_at, 'a link under the text');

        $story->update(['content' => $story->content.'<p>The studio has since added two more levels and a new boss to fight.</p>']);
        $this->assertNotNull($story->fresh()->content_updated_at);

        $draft = $this->piece('Still writing', ['status' => 'draft', 'published_at' => null]);
        $draft->update(['content' => '<p>A whole new paragraph with more than eight words in it altogether.</p>']);
        $this->assertNull($draft->fresh()->content_updated_at);

        $guide = Guide::create(['title' => 'Quake guide', 'slug' => 'quake-guide', 'difficulty' => 'beginner', 'author_id' => $this->admin->id, 'status' => 'published', 'published_at' => now()->subMonth(), 'content' => '<p>Old.</p>']);
        $guide->update(['content' => '<p>Everything in this guide has been written again for the new season.</p>']);
        $this->assertNotNull($guide->fresh()->content_updated_at);
    }

    public function test_the_sitemap_gives_the_date_of_the_text_and_leaves_hidden_pieces_out(): void
    {
        $this->piece('An old story', ['published_at' => '2026-03-04 10:00:00']);
        $this->piece('Kept out of search', ['is_noindex' => true]);

        $xml = $this->get('/sitemap-articles.xml')->assertOk()->getContent();

        $this->assertStringContainsString('2026-03-04T10:00:00', $xml, 'not the day the row was last touched');
        $this->assertStringNotContainsString('kept-out-of-search', $xml);
        $this->assertStringNotContainsString('kept-out-of-search', $this->get('/sitemap-news.xml')->getContent());
    }

    public function test_the_most_read_piece_on_a_phrase_is_the_main_one(): void
    {
        $old = $this->piece('Quake campaign review', ['focus_keyword' => 'Quake campaign']);
        $new = $this->piece('Quake campaign is out', ['focus_keyword' => 'quake campaign', 'published_at' => now()->subDay()]);
        $this->read('/news/quake-campaign-review', 40);

        $seen = OwnLinks::rivals('quake campaign', '', $new);
        $this->assertSame([1, false, $old->title, false], [$seen['rivals'], $seen['is_main'], $seen['main']['title'], $seen['main']['linked']]);
        $this->assertTrue(OwnLinks::rivals('quake campaign', '<a href="/news/quake-campaign-review">x</a>', $new)['main']['linked']);
        $this->assertTrue(OwnLinks::rivals('quake campaign', '', $old)['is_main']);
        $this->assertSame('article-'.$old->id, array_key_first(OwnLinks::for('Something else', 'quake campaign', '', null, $new)));

        $rows = collect(SeoAudit::rows())->keyBy('title');
        $this->assertNotContains('phrase', array_column($rows[$old->title]['problems'], 'id'));
        $this->assertContains('phrase', array_column($rows[$new->title]['problems'], 'id'));
    }

    public function test_an_older_piece_is_made_to_lead_here_with_one_press(): void
    {
        $new = $this->piece('Quake campaign is out', ['focus_keyword' => 'quake campaign']);
        $old = $this->piece('What the Quake campaign will be', ['content' => '<p>The Quake campaign is coming.</p>', 'published_at' => now()->subMonth()]);

        Livewire::test(EditNews::class, ['record' => $new->getRouteKey()])
            ->assertSee('None of our pieces lead here yet.')
            ->callAction(TestAction::make('from-article-'.$old->id)->schemaComponent('incoming_links', schema: 'form'))
            ->assertNotified('Linked');

        $this->assertStringContainsString('/news/quake-campaign-is-out">Quake campaign</a> is coming.', $old->fresh()->content);
        $this->assertNull($old->fresh()->content_updated_at, 'the reader has nothing new there');
        $this->assertSame(1, OwnLinks::incoming($new->fresh())['count']);
        $this->assertCount(0, OwnLinks::incoming($new->fresh())['offers']);
    }

    public function test_the_page_puts_first_what_people_find_and_narrows_by_problem(): void
    {
        $this->piece('Nobody reads this one');
        $this->piece('Everybody reads this one', ['content' => '<p>See <a href="/news/nobody-reads-this-one">that</a>.</p>']);
        $this->piece('Hidden on purpose', ['is_noindex' => true]);
        $this->read('/news/everybody-reads-this-one', 90);

        $page = Livewire::test(SeoDesk::class)->assertSeeInOrder(['Everybody reads this one', 'Nobody reads this one'])->assertDontSee('Hidden on purpose');
        $page->call('pick', 'links')->assertSee('Nobody reads this one')->assertDontSee('Everybody reads this one');
        $page->call('pick', 'incoming')->assertSee('Everybody reads this one')->assertDontSee('Nobody reads this one');
        $page->call('pick', '')->call('file', 'reviews')->assertSee('Nothing to mend here.');
    }

    public function test_an_old_review_comes_up_until_somebody_says_it_still_holds(): void
    {
        $review = $this->piece('Quake review', ['published_at' => now()->subMonths(14)], 'reviews');
        $this->piece('Quake news from back then', ['published_at' => now()->subMonths(14)]);
        $touched = $review->fresh()->updated_at;
        $this->travel(1)->hours();

        $page = Livewire::test(SeoDesk::class)->call('pick', 'old')->assertSee('Quake review')->assertDontSee('Quake news from back then');
        $page->call('stillRight', 'article-'.$review->id)->assertDontSee('Quake review');

        $this->assertTrue($review->fresh()->updated_at->equalTo($touched));
        $this->assertNull($review->fresh()->content_updated_at);
    }

    public function test_other_searches_are_kept_with_the_piece(): void
    {
        $story = $this->piece('Quake campaign is out', ['focus_keyword' => 'quake campaign']);

        Livewire::test(EditNews::class, ['record' => $story->getRouteKey()])
            ->fillForm(['related_phrases' => ['quake campaign price', 'quake campaign length']])
            ->call('save')->assertHasNoFormErrors();

        $this->assertSame(['quake campaign price', 'quake campaign length'], $story->fresh()->related_phrases);
    }

    public function test_a_reader_has_no_business_there(): void
    {
        $this->actingAs(User::factory()->create());

        $this->assertFalse(SeoDesk::canAccess());
    }
}
