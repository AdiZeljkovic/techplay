<?php

namespace Tests\Feature;

use App\Filament\Resources\GuideResource\Pages\CreateGuide;
use App\Filament\Resources\GuideResource\Pages\ListGuides;
use App\Filament\Resources\MediaResource\Pages\EditMedia;
use App\Filament\Resources\MediaResource\Pages\ListMedia;
use App\Filament\Resources\NewsResource\Pages\CreateNews;
use App\Filament\Resources\NewsResource\Pages\EditNews;
use App\Filament\Resources\NewsResource\Pages\ListNews;
use App\Filament\Resources\ReviewResource;
use App\Filament\Resources\ReviewResource\Pages\EditReview;
use App\Models\Article;
use App\Models\Category;
use App\Models\Game;
use App\Models\Guide;
use App\Models\Media;
use App\Models\User;
use App\Services\OwnLinks;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Actions\Testing\TestAction;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Writing, publishing and illustrating a piece, the way the newsroom does it:
 * through the screens, with the buttons that are on them.
 */
class ContentStudioTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Category $news;

    private Category $reviews;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->admin = User::factory()->create();
        $this->admin->assignRole('Super Admin');
        $this->actingAs($this->admin->fresh());
        Filament::setCurrentPanel(Filament::getPanel('admin'));

        $this->news = $this->category('news');
        $this->reviews = $this->category('reviews');
    }

    private function category(string $type): Category
    {
        $parent = Category::create(['name' => $type, 'slug' => $type.'-root', 'type' => $type]);

        return Category::create(['name' => $type.' leaf', 'slug' => $type.'-leaf', 'type' => $type, 'parent_id' => $parent->id]);
    }

    /** @return array<string, mixed> */
    private function story(array $with = []): array
    {
        return [
            'title' => 'Quake gets a free new campaign',
            'slug' => 'quake-gets-a-free-new-campaign',
            'content' => '<p>Five new levels are out today.</p>',
            'category_id' => $this->news->id,
            'author_id' => $this->admin->id,
            ...$with,
        ];
    }

    private function published(array $with = []): Article
    {
        return Article::factory()->create([
            'category_id' => $this->news->id,
            'author_id' => $this->admin->id,
            'status' => 'published',
            'published_at' => now()->subDays(3),
            'is_featured_in_hero' => false,
            ...$with,
        ]);
    }

    public function test_a_story_is_published_with_one_button_and_dated_when_it_was_pressed(): void
    {
        $form = Livewire::test(CreateNews::class)
            ->assertSee('Publish now')
            ->assertSee('Save draft')
            ->fillForm($this->story());

        // An hour of writing.
        $this->travel(1)->hours();

        $form->callAction(TestAction::make('publish')->schemaComponent('form-actions', schema: 'content'))
            ->assertHasNoFormErrors()
            ->assertNotified('Published');

        $story = Article::where('slug', 'quake-gets-a-free-new-campaign')->sole();
        $this->assertSame('published', $story->status);
        $this->assertTrue($story->published_at->isSameMinute(now()), 'dated when the form was opened, not when it went out');
    }

    public function test_the_same_button_schedules_when_the_date_is_ahead(): void
    {
        $when = now()->addDay()->setTime(10, 0);

        Livewire::test(CreateNews::class)
            ->fillForm($this->story(['published_at' => $when->toDateTimeString()]))
            ->assertSee('Schedule for '.$when->format('j M, H:i'))
            ->callAction(TestAction::make('publish')->schemaComponent('form-actions', schema: 'content'))
            ->assertHasNoFormErrors();

        $story = Article::where('slug', 'quake-gets-a-free-new-campaign')->sole();
        $this->assertSame('scheduled', $story->status);
        $this->assertTrue($story->published_at->equalTo($when));
    }

    public function test_a_date_chosen_in_the_past_is_kept(): void
    {
        Livewire::test(CreateNews::class)
            ->fillForm($this->story(['published_at' => '2026-12-20 09:30:00', 'status' => 'published']))
            ->call('create')
            ->assertHasNoFormErrors();

        $this->assertSame('2026-12-20 09:30', Article::where('slug', 'quake-gets-a-free-new-campaign')->sole()->published_at->format('Y-m-d H:i'));
    }

    public function test_a_piece_with_something_missing_stays_a_draft(): void
    {
        Livewire::test(CreateNews::class)
            ->fillForm($this->story(['category_id' => null]))
            ->callAction(TestAction::make('publish')->schemaComponent('form-actions', schema: 'content'))
            ->assertHasFormErrors(['category_id'])
            ->assertSet('data.status', 'draft')
            ->assertSee('Publish now');

        $this->assertSame(0, Article::count());
    }

    public function test_save_draft_publishes_nothing(): void
    {
        Livewire::test(CreateNews::class)->fillForm($this->story())->call('create')->assertHasNoFormErrors();

        $this->assertSame('draft', Article::sole()->status);
    }

    public function test_correcting_a_published_story_does_not_move_its_date(): void
    {
        $story = $this->published(['content' => '<p>Old.</p>']);
        $was = $story->published_at->format('Y-m-d H:i');

        Livewire::test(EditNews::class, ['record' => $story->getKey()])
            ->assertDontSee('Publish now')
            ->assertSee('Save changes')
            ->fillForm(['title' => 'Quake gets a free campaign'])
            ->call('save')
            ->assertHasNoFormErrors()
            ->assertNotified('Changes are on the site');

        $this->assertSame($was, $story->fresh()->published_at->format('Y-m-d H:i'));
    }

    public function test_a_guide_is_published_and_never_scheduled(): void
    {
        Livewire::test(CreateGuide::class)
            ->fillForm([
                'title' => 'How to find it',
                'slug' => 'how-to-find-it',
                'content' => '<p>Look up.</p>',
                'difficulty' => 'beginner',
                'author_id' => $this->admin->id,
                'published_at' => now()->addDay()->toDateTimeString(),
            ])
            ->assertDontSee('Schedule for')
            ->callAction(TestAction::make('publish')->schemaComponent('form-actions', schema: 'content'))
            ->assertHasNoFormErrors();

        $this->assertSame('published', Guide::sole()->status);
    }

    /** Somebody who left the newsroom stood there as a number, and nothing saved. */
    public function test_a_piece_by_somebody_who_left_can_still_be_saved(): void
    {
        $gone = User::factory()->create(['username' => 'gone-writer']);
        $story = $this->published(['author_id' => $gone->id, 'content' => '<p>Text.</p>']);

        Livewire::test(EditNews::class, ['record' => $story->getKey()])
            ->fillForm(['title' => 'A corrected headline'])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame('A corrected headline', $story->fresh()->title);
        $this->assertSame($gone->id, $story->fresh()->author_id);
    }

    public function test_a_review_with_genres_written_the_old_way_can_be_saved(): void
    {
        $review = $this->published([
            'category_id' => $this->reviews->id,
            'content' => '<p>Text.</p>',
            'review_score' => 8,
            'review_data' => [
                'genres' => ['action', 'Role-playing (RPG)', 'Farming sim'],
                'ratings' => ['gameplay' => 8, 'visuals' => 8, 'audio' => 8, 'narrative' => 8, 'replayability' => 8],
            ],
        ]);

        Livewire::test(EditReview::class, ['record' => $review->getKey()])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame(['Action', 'RPG', 'Farming sim'], $review->fresh()->review_data['genres']);
        $this->assertSame(['RPG'], ReviewResource::genres(['rpg', 'RPG', ' Role-playing (RPG) ', '']));
    }

    public function test_a_story_goes_on_the_homepage_and_off_it_from_the_list(): void
    {
        $story = $this->published();
        $pin = TestAction::make('pin')->table($story);

        $list = Livewire::test(ListNews::class)->call('loadTable');

        $list->callAction($pin);
        $this->assertTrue($story->fresh()->is_featured_in_hero);

        $list->callAction($pin);
        $this->assertFalse($story->fresh()->is_featured_in_hero);
    }

    public function test_a_guide_is_not_offered_the_homepage(): void
    {
        $guide = Guide::create([
            'title' => 'How to', 'slug' => 'how-to', 'excerpt' => 'x', 'content' => 'y',
            'difficulty' => 'beginner', 'status' => 'published', 'author_id' => $this->admin->id,
        ]);

        Livewire::test(ListGuides::class)
            ->call('loadTable')
            ->assertSee('How to')
            ->assertActionDoesNotExist(TestAction::make('pin')->table($guide))
            ->assertTableFilterExists('difficulty')
            ->assertDontSee('On the homepage');
    }

    public function test_pictures_are_added_several_at_once_under_their_own_names(): void
    {
        Storage::fake('public');

        Livewire::test(ListMedia::class)
            ->callAction('upload', [
                'pictures' => [
                    UploadedFile::fake()->image('hollow knight silksong.jpg', 1200, 630),
                    UploadedFile::fake()->image('ace attorney.png', 800, 450),
                ],
                'collection' => 'articles',
            ])
            ->assertHasNoFormErrors()
            ->assertNotified('2 pictures added');

        $this->assertSame(2, Media::where('collection', 'articles')->count());

        $knight = Media::where('title', 'hollow knight silksong')->sole();
        $this->assertSame([1200, 630], [$knight->width, $knight->height]);
        Storage::disk('public')->assertExists($knight->path);
    }

    public function test_the_library_finds_a_picture_by_name_and_what_has_no_alt_text(): void
    {
        $named = Media::create(['title' => 'Ace Attorney key art', 'path' => 'articles/A.jpg', 'mime_type' => 'image/jpeg', 'collection' => 'articles', 'alt_text' => 'Phoenix Wright']);
        $bare = Media::create(['title' => null, 'path' => 'articles/B.jpg', 'mime_type' => 'image/jpeg', 'collection' => 'articles']);

        Livewire::test(ListMedia::class)
            ->call('loadTable')
            ->assertSee('No alt text')
            ->searchTable('attorney')
            ->assertCanSeeTableRecords([$named])
            ->assertCanNotSeeTableRecords([$bare])
            ->searchTable('')
            ->filterTable('no_alt')
            ->assertCanSeeTableRecords([$bare])
            ->assertCanNotSeeTableRecords([$named]);
    }

    /** A path, a whole address and a picture inside the text all count. */
    public function test_a_picture_says_what_uses_it_before_it_is_deleted(): void
    {
        $picture = Media::create(['title' => 'Key art', 'path' => 'articles/01_A.jpg', 'mime_type' => 'image/jpeg', 'collection' => 'articles']);

        $this->assertCount(0, $picture->usedIn());

        $this->published(['title' => 'By path', 'featured_image_url' => 'articles/01_A.jpg']);
        $this->published(['title' => 'By address', 'featured_image_url' => 'https://example.test/storage/articles/01_A.jpg']);
        $this->published(['title' => 'In the text', 'content' => '<p><img src="/storage/articles/01_A.jpg"></p>']);
        // `_` stands for any character in LIKE unless it is escaped.
        $this->published(['title' => 'Another picture', 'featured_image_url' => 'articles/01xA.jpg']);

        $this->assertEqualsCanonicalizing(['By path', 'By address', 'In the text'], $picture->usedIn()->pluck('title')->all());

        Livewire::test(EditMedia::class, ['record' => $picture->getKey()])
            ->assertSee('By address')
            ->assertDontSee('Another picture')
            ->mountAction('delete')
            ->assertMountedActionModalSee('3 pieces use it');
    }

    public function test_a_cover_is_picked_from_the_library_with_its_description(): void
    {
        Media::create(['title' => 'Ace Attorney key art', 'path' => 'articles/A.jpg', 'mime_type' => 'image/jpeg', 'collection' => 'articles', 'alt_text' => 'Phoenix Wright points']);

        $story = $this->published(['content' => '<p>Text.</p>', 'featured_image_url' => null, 'featured_image_alt' => null]);
        $form = Livewire::test(EditNews::class, ['record' => $story->getKey()]);

        $form->callAction(
            TestAction::make('choose_from_library')->schemaComponent('cover', schema: 'form'),
            ['selected_path' => 'articles/A.jpg'],
        )->assertHasNoFormErrors()
            ->assertSet('data.featured_image_url', 'articles/A.jpg')
            ->assertSet('data.featured_image_alt', 'Phoenix Wright points');
    }

    /** The browser used to drop whatever was past a hundred characters without a word. */
    public function test_a_long_headline_is_kept_whole_and_one_that_is_too_long_is_refused_aloud(): void
    {
        $long = 'Johnny Depp is reportedly returning as Jack Sparrow in Pirates of the Caribbean 6, but in a smaller role';

        Livewire::test(CreateNews::class)
            ->assertDontSee('maxlength', escape: false)
            ->fillForm($this->story(['title' => $long]))
            ->call('create')
            ->assertHasNoFormErrors();

        $this->assertSame($long, Article::sole()->title);

        Livewire::test(CreateNews::class)
            ->fillForm($this->story(['title' => str_repeat('word ', 40), 'slug' => 'other']))
            ->call('create')
            ->assertHasFormErrors(['title']);
    }

    public function test_the_score_stands_beside_publishing_and_follows_the_text(): void
    {
        Livewire::test(CreateNews::class)
            ->assertSee('The checks start with the headline.')
            ->fillForm($this->story(['focus_keyword' => 'quake campaign']))
            ->assertSee('No link to our own pages')
            ->assertSee('Phrase is in the title')
            ->assertSeeHtml('tp-seo-jump');
    }

    public function test_our_own_pages_are_offered_and_linked_with_one_press(): void
    {
        $game = Game::create(['name' => 'Quake Champions', 'slug' => 'quake-champions']);
        $older = $this->published(['title' => 'Quake Champions gets a new map', 'slug' => 'quake-champions-new-map', 'game_id' => $game->id]);
        $this->published(['title' => 'Something else entirely', 'slug' => 'something-else', 'game_id' => null]);

        $form = Livewire::test(CreateNews::class)
            ->fillForm($this->story(['title' => 'Quake Champions is free', 'game_id' => $game->id, 'content' => '<p>Get Quake Champions today.</p>']))
            ->assertSee('Quake Champions gets a new map')
            ->assertDontSee('Something else entirely')
            ->callAction(TestAction::make('link-game-'.$game->id)->schemaComponent('own_links', schema: 'form'))
            ->callAction(TestAction::make('link-article-'.$older->id)->schemaComponent('own_links', schema: 'form'))
            ->assertDontSee('No link to our own pages');

        $form->call('create')->assertHasNoFormErrors();

        $text = Article::where('title', 'Quake Champions is free')->sole()->content;
        $this->assertStringContainsString('/games/quake-champions"', $text);
        $this->assertStringContainsString('Read more: <a', $text);
        $this->assertStringContainsString('/news/quake-champions-new-map"', $text);
    }

    public function test_any_page_of_ours_can_be_found_and_linked(): void
    {
        $game = Game::create(['name' => 'Quake Champions', 'slug' => 'quake-champions']);
        $guide = $this->published(['title' => 'Quake for beginners', 'slug' => 'quake-for-beginners']);
        $this->published(['title' => 'Quake in a drawer', 'slug' => 'quake-draft', 'status' => 'draft']);

        $this->assertSame(['article-'.$guide->id, 'game-'.$game->id], array_keys(OwnLinks::search('quake')));
        $this->assertSame([], OwnLinks::search('q'));
        $this->assertNull(OwnLinks::page('game-999'));
        $this->assertNull(OwnLinks::page(null));

        Livewire::test(CreateNews::class)
            ->fillForm($this->story(['title' => 'Elon Musk said a thing', 'content' => '<p>He did.</p>']))
            ->callAction(TestAction::make('find-page')->schemaComponent('own_links', schema: 'form'), ['page' => 'article-'.$guide->id])
            ->assertHasNoFormErrors()
            ->assertSee('Leads to other pages of ours');
    }

    /**
     * The button that copies a picture's address had a double quote in its
     * script. Filament escapes those with a backslash, HTML does not read one,
     * so the attribute ended there and the button did nothing.
     */
    public function test_the_copy_button_is_a_script_a_browser_can_read(): void
    {
        Media::create(['path' => 'media/cover.jpg', 'mime_type' => 'image/jpeg', 'size' => 10]);

        $html = Livewire::test(ListMedia::class)->loadTable()->html();

        $this->assertSame(1, preg_match('/x-on:click="(window\.navigator\.clipboard[^"]*)"/', $html, $found));
        $this->assertStringContainsString('cover.jpg', $found[1]);
        $this->assertStringEndsWith('.success().send())', $found[1]);
    }
}
