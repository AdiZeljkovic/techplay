<?php

namespace Tests\Feature;

use App\Filament\Resources\GuideResource\Pages\CreateGuide;
use App\Filament\Resources\NewsResource\Pages\CreateNews;
use App\Filament\Resources\NewsResource\Pages\EditNews;
use App\Filament\Resources\ReviewResource\Pages\CreateReview;
use App\Models\Article;
use App\Models\Category;
use App\Models\Comment;
use App\Models\Guide;
use App\Models\PieceDraft;
use App\Models\Report;
use App\Models\User;
use App\Notifications\AdminAlert;
use App\Services\PiecePreview;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Three promises of the writing screen: what is typed is not lost, it can be
 * looked at before it is out, and the people it concerns hear of it.
 */
class WritingIsKeptTest extends TestCase
{
    use RefreshDatabase;

    private User $writer;

    private Category $news;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->writer = $this->staff('Editor-in-Chief');
        $this->actingAs($this->writer);
        Filament::setCurrentPanel(Filament::getPanel('admin'));

        $this->news = $this->category('news', 'Gaming');
    }

    private function category(string $type, string $name): Category
    {
        $parent = Category::create(['name' => $type, 'slug' => $type.'-root', 'type' => $type]);

        return Category::create(['name' => $name, 'slug' => $type.'-leaf', 'type' => $type, 'parent_id' => $parent->id]);
    }

    private function staff(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user->fresh();
    }

    private function story(array $with = []): Article
    {
        return Article::factory()->create([
            'category_id' => $this->news->id,
            'author_id' => $this->writer->id,
            'status' => 'published',
            'published_at' => now()->subDays(3),
            ...$with,
        ]);
    }

    /** What the browser sends, every ten seconds. */
    private function keep(array $data, ?string $token = null, array $with = []): TestResponse
    {
        return $this->postJson('/admin/keep-draft', [
            'token' => $token ?? Str::random(40),
            'kind' => 'news',
            'piece' => null,
            'state' => json_encode(['data' => $data, 'files' => [], 'opened' => null]),
            ...$with,
        ]);
    }

    public function test_an_unsaved_story_is_offered_back_and_gone_once_it_is_saved(): void
    {
        $text = ['type' => 'doc', 'content' => [['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'Half a sentence about Quake']]]]];

        $this->keep(['title' => 'Quake returns', 'slug' => 'quake-returns', 'content' => $text, 'category_id' => $this->news->id])
            ->assertOk()
            ->assertJson(['kept' => now()->format('H:i')]);

        $this->assertSame(0, Article::count(), 'keeping a text wrote it into the articles');

        $draft = PieceDraft::sole();
        $form = Livewire::test(CreateNews::class)
            ->assertSee('Unsaved text from today')
            ->assertSee('Quake returns')
            ->call('continueDraft', $draft->token)
            ->assertDontSee('Unsaved text from today')
            ->assertSet('data.title', 'Quake returns')
            ->assertSet('keepAs', $draft->token);

        $form->call('create')->assertHasNoFormErrors();

        $this->assertStringContainsString('Half a sentence about Quake', Article::sole()->content);
        $this->assertSame(0, PieceDraft::count());

        // The copy that was still on its way when Save was pressed.
        $this->keep(['title' => 'Quake returns'], $draft->token)->assertJson(['kept' => null]);
        $this->assertSame(0, PieceDraft::count());
    }

    public function test_a_screen_nobody_wrote_on_keeps_nothing(): void
    {
        $this->keep(['title' => null, 'content' => ['type' => 'doc', 'content' => [['type' => 'paragraph']]]])
            ->assertJson(['kept' => null]);

        $this->assertSame(0, PieceDraft::count());
    }

    public function test_continuing_an_old_text_does_not_take_a_published_story_off_the_site(): void
    {
        $story = $this->story(['status' => 'draft', 'title' => 'Before']);
        $this->keep(['title' => 'After', 'status' => 'draft'], with: ['piece' => $story->id])->assertOk();

        $story->update(['status' => 'published']);

        Livewire::test(EditNews::class, ['record' => $story->getRouteKey()])
            ->call('continueDraft', PieceDraft::sole()->token)
            ->assertSet('data.title', 'After')
            ->assertSet('data.status', 'published');

        $this->assertSame('Before', $story->fresh()->title, 'nothing is saved until somebody saves it');
    }

    public function test_nobody_is_offered_or_can_open_another_persons_text(): void
    {
        $this->keep(['title' => 'Mine alone']);
        $token = PieceDraft::sole()->token;

        $this->actingAs($this->staff('Super Admin'));

        Livewire::test(CreateNews::class)
            ->assertDontSee('Mine alone')
            ->call('continueDraft', $token)
            ->assertSet('data.title', null)
            ->call('throwDraftAway', $token);

        $this->keep(['title' => 'Overwritten'], $token)->assertForbidden();
        $this->assertSame('Mine alone', PieceDraft::sole()->title);
    }

    public function test_a_reader_cannot_keep_anything(): void
    {
        $this->actingAs(User::factory()->create());

        $this->assertContains($this->keep(['title' => 'Hello'])->status(), [401, 403]);
        $this->assertSame(0, PieceDraft::count());
    }

    public function test_a_story_is_previewed_without_being_saved(): void
    {
        $address = Livewire::test(CreateNews::class)
            ->fillForm([
                'title' => 'A headline nobody has read',
                'slug' => 'a-headline-nobody-has-read',
                'content' => '<p>The first paragraph.</p><script>alert(1)</script>',
                'category_id' => $this->news->id,
                'author_id' => $this->writer->id,
            ])
            ->instance()->previewAddress();

        $this->assertSame(0, Article::count());

        $key = Str::afterLast($address, '/');
        $this->get($address)->assertOk()->assertSee('/preview/'.$key)->assertSee('A headline nobody has read');

        $sent = $this->getJson("/api/v1/preview/{$key}")
            ->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.kind', 'news')
            ->assertJsonPath('data.piece.title', 'A headline nobody has read')
            ->assertJsonPath('data.piece.category.name', 'Gaming')
            ->json('data.piece');

        $this->assertStringContainsString('The first paragraph.', $sent['content']);
        $this->assertStringNotContainsString('<script', $sent['content']);
    }

    public function test_a_change_to_a_published_story_is_previewed_and_the_page_stays_as_it_was(): void
    {
        $story = $this->story(['title' => 'As it is']);

        $address = Livewire::test(EditNews::class, ['record' => $story->getRouteKey()])
            ->fillForm(['title' => 'As it could be'])
            ->instance()->previewAddress();

        $this->getJson('/api/v1/preview/'.Str::afterLast($address, '/'))->assertJsonPath('data.piece.title', 'As it could be');
        $this->getJson("/api/v1/news/{$story->slug}")->assertJsonPath('data.title', 'As it is');
        $this->assertSame('As it is', $story->fresh()->title);
    }

    public function test_reviews_and_guides_are_previewed_in_their_own_shape(): void
    {
        $reviews = $this->category('reviews', 'Reviews');

        $review = Livewire::test(CreateReview::class)
            ->fillForm(['title' => 'Quake review', 'content' => '<p>Loud.</p>', 'category_id' => $reviews->id])
            ->instance()->previewAddress();
        $guide = Livewire::test(CreateGuide::class)
            ->fillForm(['title' => 'How to find every secret', 'content' => '<p>Look up.</p>'])
            ->instance()->previewAddress();

        $this->getJson('/api/v1/preview/'.Str::afterLast($review, '/'))
            ->assertOk()->assertJsonPath('data.kind', 'reviews')->assertJsonStructure(['data' => ['piece' => ['review_data' => ['ratings', 'pros']]]]);
        $this->getJson('/api/v1/preview/'.Str::afterLast($guide, '/'))
            ->assertOk()->assertJsonPath('data.kind', 'guides')->assertJsonPath('data.piece.title', 'How to find every secret');

        $this->assertSame(0, Article::count() + Guide::count());
    }

    public function test_a_preview_is_for_the_newsroom_and_lasts_an_hour(): void
    {
        $key = PiecePreview::put('news', ['title' => 'Soon', 'category_id' => $this->news->id]);

        $this->getJson('/api/v1/preview/'.Str::random(40))->assertNotFound();

        $this->travel(61)->minutes();
        $this->getJson("/api/v1/preview/{$key}")->assertNotFound();
        $this->get("/admin/preview/{$key}")->assertOk()->assertSee('press Preview again');

        auth()->logout();
        $this->get("/admin/preview/{$key}")->assertRedirect();
    }

    public function test_a_piece_sent_for_review_is_heard_by_those_who_can_publish_and_not_by_its_sender(): void
    {
        Notification::fake();
        $other = $this->staff('Editor');
        $moderator = $this->staff('Moderator');

        $story = $this->story(['status' => 'draft']);
        $story->update(['status' => 'ready_for_review']);
        $story->update(['excerpt' => 'A comma.']);

        Notification::assertSentToTimes($other, AdminAlert::class, 1);
        Notification::assertNotSentTo([$this->writer, $moderator], AdminAlert::class);
    }

    public function test_the_author_hears_that_a_scheduled_story_went_out(): void
    {
        Notification::fake();
        $journalist = $this->staff('Journalist');
        $this->story(['status' => 'scheduled', 'published_at' => now()->subMinute(), 'author_id' => $journalist->id]);

        auth()->logout();
        $this->artisan('articles:publish-scheduled')->assertSuccessful();

        Notification::assertSentToTimes($journalist, AdminAlert::class, 1);
    }

    public function test_comments_and_reports_are_heard_in_the_panel_and_not_on_the_members_own_page(): void
    {
        $moderator = $this->staff('Moderator');
        $reader = User::factory()->create(['display_name' => 'Ana <b>K</b>']);

        $comment = Comment::create([
            'user_id' => $reader->id,
            'commentable_type' => Article::class,
            'commentable_id' => $this->story()->id,
            'content' => "It's great",
            'status' => 'approved',
        ]);
        Report::create(['user_id' => $reader->id, 'reportable_type' => Comment::class, 'reportable_id' => $comment->id, 'status' => 'pending']);

        $heard = $moderator->notifications()->get()->pluck('data');
        $this->assertCount(2, $heard);

        $about = $heard->firstWhere('title', 'Ana &lt;b&gt;K&lt;/b&gt; commented');
        $this->assertSame('It&#039;s great', $about['body']);
        $this->assertSame("/admin/comments/{$comment->id}/edit", $about['actions'][0]['url']);

        $this->actingAs($moderator, 'sanctum')->getJson('/api/v1/user/notifications/counts')->assertJsonPath('unread_notifications', 0);
        $this->assertSame(0, $reader->notifications()->count());
    }
}
