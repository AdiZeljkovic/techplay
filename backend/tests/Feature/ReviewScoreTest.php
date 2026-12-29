<?php

namespace Tests\Feature;

use App\Filament\Resources\ReviewResource\Pages\CreateReview;
use App\Filament\Resources\ReviewResource\Pages\EditReview;
use App\Models\Article;
use App\Models\Category;
use App\Models\User;
use App\Services\ReviewScore;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Half the average of five pillars, half the reviewer's impression, and the
 * reviews scored before that left exactly as they were published.
 */
class ReviewScoreTest extends TestCase
{
    use RefreshDatabase;

    /** The worked example in the editor-in-chief's own specification. */
    private const WITCHER = [
        'ratings' => ['gameplay' => 6.0, 'narrative' => 9.5, 'presentation' => 8.5, 'content' => 9.5, 'performance' => 7.0],
        'author_impression' => 10,
    ];

    private const OLD = ['ratings' => ['gameplay' => 9, 'visuals' => 8, 'audio' => 8, 'narrative' => 7, 'replayability' => 8]];

    private function review(array $data, ?float $score = null, string $status = 'draft'): Article
    {
        $parent = Category::create(['name' => 'Reviews', 'slug' => 'reviews-root-'.uniqid(), 'type' => 'reviews']);
        $category = Category::create(['name' => 'AAA', 'slug' => 'reviews-'.uniqid(), 'type' => 'reviews', 'parent_id' => $parent->id]);

        return Article::factory()->create([
            'category_id' => $category->id,
            'author_id' => User::factory()->create()->id,
            'status' => $status,
            'published_at' => now()->subDay(),
            'review_score' => $score,
            'review_data' => $data,
        ])->fresh();
    }

    private function signInToTheAdmin(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $admin = User::factory()->create();
        $admin->assignRole('Super Admin');
        $this->actingAs($admin->fresh());
        Filament::setCurrentPanel(Filament::getPanel('admin'));
    }

    public function test_the_specifications_own_example_comes_out_as_written(): void
    {
        $this->assertSame(9.1, ReviewScore::final(self::WITCHER));
    }

    public function test_a_half_is_always_rounded_up_and_never_lost_to_a_float(): void
    {
        foreach ([[7.0, 7.1, 7.1], [8.0, 8.1, 8.1], [9.0, 9.1, 9.1], [1.0, 1.0, 1.0], [10, 10, 10.0]] as [$all, $impression, $expected]) {
            $this->assertSame($expected, ReviewScore::final([
                'ratings' => array_fill_keys(ReviewScore::PILLARS, $all),
                'author_impression' => $impression,
            ]));
        }
    }

    public function test_a_gap_is_not_a_zero(): void
    {
        $this->assertNull(ReviewScore::final(['ratings' => self::WITCHER['ratings']]));
        $this->assertNull(ReviewScore::final(['ratings' => ['gameplay' => 9], 'author_impression' => 9]));
    }

    public function test_saving_a_review_sets_the_score_whatever_was_sent_with_it(): void
    {
        $this->assertEquals(9.1, $this->review(self::WITCHER, 2.0)->review_score);
    }

    public function test_an_older_review_keeps_the_score_it_was_published_with(): void
    {
        $review = $this->review(self::OLD, 8.0);
        $review->update(['title' => 'A corrected title', 'review_data' => [...self::OLD, 'conclusion' => 'Still good.']]);

        $this->assertEquals(8.0, $review->fresh()->review_score);
        $this->assertTrue(ReviewScore::isOld($review->review_data));
    }

    public function test_the_reader_gets_five_pillars_in_order_and_not_the_impression(): void
    {
        $shuffled = [...self::WITCHER, 'ratings' => array_reverse(self::WITCHER['ratings'], true)];
        $review = $this->review($shuffled, null, 'published');

        $data = $this->getJson("/api/v1/reviews/{$review->slug}")->assertOk()->json();
        $data = $data['data'] ?? $data;

        $this->assertSame(ReviewScore::PILLARS, array_keys($data['review_data']['ratings']));
        $this->assertArrayNotHasKey('author_impression', $data['review_data']);
        $this->assertEquals(9.1, $data['review_score']);
    }

    public function test_the_form_works_the_score_out_as_it_is_filled_in(): void
    {
        $this->signInToTheAdmin();

        $form = Livewire::test(CreateReview::class);
        foreach (self::WITCHER['ratings'] as $pillar => $value) {
            $form->set("data.review_data.ratings.{$pillar}", $value);
        }
        $this->assertNull($form->get('data.review_score'), 'nothing is shown until the impression is in');

        $form->set('data.review_data.author_impression', 10);
        $this->assertEquals(9.1, $form->get('data.review_score'));
    }

    public function test_opening_and_saving_an_older_review_loses_none_of_it(): void
    {
        $this->signInToTheAdmin();
        $review = $this->review(self::OLD, 8.0);
        $review->author->assignRole('Journalist');

        Livewire::test(EditReview::class, ['record' => $review->getRouteKey()])
            ->assertFormFieldIsVisible('review_data.ratings.visuals')
            ->assertFormFieldIsHidden('review_data.ratings.presentation')
            ->call('save')
            ->assertHasNoFormErrors();

        $fresh = $review->fresh();
        $this->assertEquals(8.0, $fresh->review_score);
        $this->assertEqualsCanonicalizing(array_keys(self::OLD['ratings']), array_keys($fresh->review_data['ratings']));
        $this->assertEquals(8, $fresh->review_data['ratings']['visuals']);
    }

    public function test_an_older_review_can_be_scored_again(): void
    {
        $this->signInToTheAdmin();
        $review = $this->review(self::OLD, 8.0);
        $review->author->assignRole('Journalist');

        $form = Livewire::test(EditReview::class, ['record' => $review->getRouteKey()])->set('data._rescore', true);
        foreach (self::WITCHER['ratings'] as $pillar => $value) {
            $form->set("data.review_data.ratings.{$pillar}", $value);
        }
        $form->set('data.review_data.author_impression', 10)->call('save')->assertHasNoFormErrors();

        $fresh = $review->fresh();
        $this->assertEquals(9.1, $fresh->review_score);
        $this->assertFalse(ReviewScore::isOld($fresh->review_data));
        $this->assertArrayNotHasKey('visuals', $fresh->review_data['ratings']);
    }
}
