<?php

namespace Tests\Feature;

use App\Filament\Components\Desk;
use App\Filament\Resources\CommentResource\Pages\ListComments;
use App\Filament\Resources\GuideResource\Pages\ListGuides;
use App\Filament\Resources\NewsResource\Pages\EditNews;
use App\Filament\Resources\NewsResource\Pages\ListNews;
use App\Filament\Resources\UserResource\Pages\ListUsers;
use App\Filament\Widgets\NewsroomConsole;
use App\Models\Article;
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

    public function test_the_dashboard_puts_unfinished_work_first(): void
    {
        $draft = $this->piece('reviews', 'A review nobody finished', 'draft');
        $this->piece('news', 'A story that is out');

        Livewire::test(NewsroomConsole::class)
            ->assertOk()
            ->assertSee('A review nobody finished')
            ->assertSee(Desk::editUrl($draft), false);

        $this->get('/admin')->assertOk();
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
}
