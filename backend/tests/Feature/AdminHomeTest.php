<?php

namespace Tests\Feature;

use App\Filament\Components\Desk;
use App\Filament\Components\Words;
use App\Filament\Resources\CommentResource\Pages\ListComments;
use App\Filament\Resources\GuideResource\Pages\ListGuides;
use App\Filament\Resources\NewsResource\Pages\EditNews;
use App\Filament\Resources\NewsResource\Pages\ListNews;
use App\Filament\Resources\UserResource\Pages\ListUsers;
use App\Filament\Widgets\NewsroomConsole;
use App\Filament\Widgets\RecentContent;
use App\Models\AnalyticsBreakdown;
use App\Models\Article;
use App\Models\BrokenLink;
use App\Models\Category;
use App\Models\Comment;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * The admin's first screen, and the shortcuts that lead out of it.
 */
class AdminHomeTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->admin = User::factory()->create();
        $this->admin->assignRole('Super Admin');
        $this->actingAs($this->admin->fresh());

        Filament::setCurrentPanel(Filament::getPanel('admin'));
        Cache::flush();
    }

    private function piece(string $type, string $title, string $status = 'published'): Article
    {
        $parent = Category::create(['name' => ucfirst($type), 'slug' => $type.'-root-'.uniqid(), 'type' => $type]);
        $section = Category::create(['name' => 'Section', 'slug' => $type.'-'.uniqid(), 'type' => $type, 'parent_id' => $parent->id]);

        return Article::factory()->create([
            'title' => $title,
            'category_id' => $section->id,
            'author_id' => $this->admin->id,
            'status' => $status,
            'published_at' => now()->subHour(),
            'is_featured_in_hero' => false,
        ]);
    }

    /** The five a reader meets first, in the order the front page shows them. */
    public function test_the_dashboard_shows_what_leads_the_homepage_and_can_take_it_down(): void
    {
        foreach (range(1, 6) as $n) {
            $this->piece('news', 'Lead '.$n)->forceFill(['is_featured_in_hero' => true, 'published_at' => now()->subDays($n)])->saveQuietly();
        }
        $this->piece('news', 'Not pinned');

        $page = Livewire::test(NewsroomConsole::class)->assertOk();
        $titles = fn () => $page->instance()->getData()['front']->pluck('title')->all();

        $this->assertSame(['Lead 1', 'Lead 2', 'Lead 3', 'Lead 4', 'Lead 5'], $titles());
        $this->assertSame($titles(), array_column($this->getJson('/api/v1/home')->json('data.hero'), 'title'));

        $page->call('unpin', Article::where('title', 'Lead 2')->value('id'))->assertDispatched('homepage-changed');

        $this->assertSame(['Lead 1', 'Lead 3', 'Lead 4', 'Lead 5', 'Lead 6'], $titles());
        $this->assertSame('published', Article::where('title', 'Lead 2')->value('status'));
        // And the site is not handed the old five from the cache.
        $this->assertNotContains('Lead 2', array_column($this->getJson('/api/v1/home')->json('data.hero'), 'title'));

        $this->get('/admin')->assertOk();
    }

    public function test_a_story_goes_on_the_homepage_from_the_list(): void
    {
        $story = $this->piece('news', 'Worth leading with');

        Livewire::test(RecentContent::class)
            ->call('loadTable')
            ->callTableAction('pin', $story)
            ->assertDispatched('homepage-changed')
            ->assertTableActionHidden('pin', $story->fresh());

        $this->assertTrue($story->fresh()->is_featured_in_hero);
    }

    public function test_somebody_who_may_not_edit_cannot_take_a_story_down(): void
    {
        $story = $this->piece('news', 'Leading');
        $story->forceFill(['is_featured_in_hero' => true])->saveQuietly();

        $this->actingAs(User::factory()->create());

        Livewire::test(NewsroomConsole::class)->call('unpin', $story->id)->assertForbidden();

        $this->assertTrue($story->fresh()->is_featured_in_hero);
    }

    /** Each of these was on the dashboard once and the owner took it out. */
    public function test_the_dashboard_carries_only_what_the_newsroom_asked_for(): void
    {
        // An hour ago is yesterday when the suite runs at midnight.
        $this->travelTo(now()->setTime(12, 0));

        $story = $this->piece('reviews', 'A review with a dead link');
        $this->piece('news', 'An unfinished story', 'draft');
        BrokenLink::create(['article_id' => $story->id, 'url' => 'https://www.example.com/gone', 'status_code' => 404, 'is_fixed' => false]);

        Livewire::test(NewsroomConsole::class)
            ->assertOk()
            ->assertSee('Hardware')
            ->assertSee('Today')
            ->assertDontSee('example.com')
            ->assertDontSee('To fix')
            ->assertDontSee('Readers say')
            ->assertDontSee('On the desk')
            ->assertDontSee('An unfinished story')
            ->assertDontSee('Coming out')
            ->assertDontSee('Game database');
    }

    /** A comment under a review opened the News screen, which does not admit reviews. */
    public function test_a_comment_leads_to_the_piece_it_is_under(): void
    {
        $review = $this->piece('reviews', 'A review people argue about');

        $comment = new Comment;
        $comment->forceFill([
            'user_id' => $this->admin->id, 'commentable_type' => Article::class, 'commentable_id' => $review->id,
            'content' => 'You&apos;re wrong', 'status' => 'approved',
        ])->save();

        Livewire::test(ListComments::class)->call('loadTable')->assertSee(Desk::editUrl($review), false);
    }

    /** `views` counts whoever asked for the page; the newsroom is shown people. */
    public function test_most_read_counts_people_and_not_requests(): void
    {
        $requested = $this->piece('news', 'Asked for by robots');
        $requested->forceFill(['views' => 9000])->saveQuietly();
        $story = $this->piece('news', 'Read by people');
        $review = $this->piece('reviews', 'Read by more people');

        foreach ([['/news/'.$story->slug, 0, 4], ['/reviews/'.$review->slug, 0, 5], ['/reviews/'.$review->slug, 1, 3], ['/news/'.$story->slug, 45, 90], ['/news/gaming', 0, 70]] as [$path, $ago, $readers]) {
            AnalyticsBreakdown::create(['day' => today()->subDays($ago)->toDateString(), 'kind' => 'page', 'value' => $path, 'visitors' => $readers, 'pageviews' => $readers, 'engagement_ms' => 0]);
        }

        $read = Livewire::test(NewsroomConsole::class)->instance()->getData()['read'];

        $this->assertSame(['Read by more people' => 8, 'Read by people' => 4], array_column($read, 'readers', 'title'));

        Livewire::test(RecentContent::class)
            ->call('loadTable')
            ->assertTableColumnStateSet('readers', 94, $story)
            ->assertTableColumnStateSet('readers', 0, $requested);

        Livewire::test(ListNews::class)
            ->call('loadTable')
            ->sortTable('readers', 'desc')
            ->assertCanSeeTableRecords([$story, $requested], inOrder: true)
            ->assertSee('94');
    }

    /**
     * Each desk's screen admits only its own kind, so a review opened through
     * the News address is a 404. The dashboard linked one that way.
     */
    public function test_every_piece_opens_on_its_own_desk(): void
    {
        foreach (['news', 'reviews', 'tech'] as $type) {
            $piece = $this->piece($type, 'A piece for '.$type);

            $this->get(Desk::editUrl($piece))->assertOk();
            $this->assertStringContainsString('/'.Desk::of($piece)['path'].'/'.$piece->slug, Desk::siteUrl($piece));
        }
    }

    public function test_an_unpublished_piece_offers_no_way_to_the_site(): void
    {
        $this->assertNull(Desk::siteUrl($this->piece('news', 'Not out yet', 'draft')));
    }

    /** The bar at the top is the same on every screen, so one is enough. */
    public function test_the_top_bar_leads_to_the_site_the_studio_and_recent_work(): void
    {
        config(['app.studio_url' => 'https://studio.example']);
        $out = $this->piece('news', 'Out already');
        $draft = $this->piece('reviews', 'Still being written', 'draft');

        $this->get('/admin/users')
            ->assertOk()
            ->assertSee('href="https://studio.example"', false)
            ->assertSee('href="'.config('app.site_url').'"', false)
            ->assertSee(Desk::editUrl($draft), false)
            ->assertSee('Light theme')
            ->assertSee('Dark theme')
            ->assertSee('Search articles, games, members');

        $this->assertSame('https://studio.example/new?url='.rawurlencode(Desk::siteUrl($out)), Desk::studioUrl($out));
        $this->assertNull(Desk::studioUrl($draft), 'The Studio reads the public page, and a draft has none.');
    }

    public function test_the_tabs_show_one_state_at_a_time(): void
    {
        $out = $this->piece('news', 'The published one');
        $draft = $this->piece('news', 'The unfinished one', 'draft');

        Livewire::test(ListNews::class)
            ->set('activeTab', 'draft')
            ->call('loadTable')
            ->assertCanSeeTableRecords([$draft])
            ->assertCanNotSeeTableRecords([$out]);

        $this->assertArrayNotHasKey('scheduled', Livewire::test(ListGuides::class)->instance()->getTabs());
    }

    /** The headline is a text area so that all of it shows, and still one line. */
    public function test_a_headline_is_saved_without_line_breaks(): void
    {
        $piece = $this->piece('news', 'Before');

        Livewire::test(EditNews::class, ['record' => $piece->getKey()])
            ->fillForm(['title' => "Two\nlines   pasted"])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame('Two lines pasted', $piece->fresh()->title);
    }

    public function test_only_the_banned_are_called_banned(): void
    {
        $free = User::factory()->create();
        $banned = User::factory()->create();
        $banned->forceFill(['is_banned' => true])->save();

        Livewire::test(ListUsers::class)
            ->call('loadTable')
            ->assertTableColumnStateSet('is_banned', 'Banned', $banned)
            ->assertTableColumnStateSet('is_banned', null, $free);
    }

    public function test_a_comment_reads_as_it_was_typed(): void
    {
        $piece = $this->piece('news', 'Commented on');

        $comment = new Comment;
        $comment->forceFill([
            'user_id' => $this->admin->id,
            'commentable_type' => Article::class,
            'commentable_id' => $piece->id,
            'content' => 'I don&apos;t agree',
            'status' => 'approved',
        ])->save();

        Livewire::test(ListComments::class)
            ->call('loadTable')
            ->assertTableColumnFormattedStateSet('content', "I don't agree", $comment);
    }

    /** Opening and editing are icons everywhere; a decision is a word. */
    public function test_rows_offer_icons_for_opening_and_words_for_deciding(): void
    {
        $actions = Livewire::test(ListComments::class)->instance()->getTable()->getFlatRecordActions();

        $this->assertTrue($actions['edit']->isIconButton());
        $this->assertTrue($actions['onSite']->isIconButton());
        $this->assertTrue($actions['spam']->isButton());
    }

    public function test_a_stored_key_is_said_in_words(): void
    {
        $this->assertSame('Games completed', Words::from('games_completed'));
        $this->assertSame('', Words::from(null));
    }
}
