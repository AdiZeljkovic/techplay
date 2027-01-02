<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\PageSeo;
use Database\Seeders\CategorySeoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A category's SEO and its page must agree on where the page is.
 *
 * What Google is told about a category is the `page_seo` row for its path.
 * That path is built from the category's type and slug, and the same mapping
 * lives on the front end in `frontend/lib/categories.ts` — two copies that have
 * to say the same thing. `news-gaming` is served at /news/gaming and
 * `tech-tech-news` at /hardware/news; get either wrong and the wording is
 * saved against a URL nobody visits, which looks exactly like the site ignoring
 * them.
 *
 * These are the mappings as the front end has them. Change one there, change it
 * here, and this test is what says so.
 */
class CategorySeoPathTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{string, string, ?string}> */
    public static function paths(): array
    {
        return [
            // section rows are the section page itself, not a category under it
            'news section' => ['news', 'news', '/news'],
            'reviews section' => ['reviews', 'reviews', '/reviews'],
            'tech section' => ['tech', 'tech', '/hardware'],

            'news child' => ['news-gaming', 'news', '/news/gaming'],
            'news child with dash' => ['news-movies-tv', 'news', '/news/movies-tv'],
            'news child hyphenated' => ['news-e-sport', 'news', '/news/e-sport'],

            'reviews child' => ['reviews-indie-gems', 'reviews', '/reviews/indie-gems'],
            'reviews child possessive' => ['reviews-editors-choice', 'reviews', '/reviews/editors-choice'],

            'tech child' => ['tech-benchmarks', 'tech', '/hardware/benchmarks'],
            // the one row carrying its prefix twice
            'tech news' => ['tech-tech-news', 'tech', '/hardware/news'],
        ];
    }

    /**
     * @dataProvider paths
     */
    public function test_it_maps_a_category_to_the_url_its_page_is_served_at(string $slug, string $type, ?string $expected): void
    {
        $category = new Category(['slug' => $slug, 'type' => $type]);

        $this->assertSame($expected, $category->seoPagePath());
    }

    public function test_a_type_without_a_public_listing_has_no_seo_path(): void
    {
        $category = new Category(['slug' => 'whatever', 'type' => 'guides']);

        $this->assertNull($category->seoPagePath());
    }

    public function test_the_seeder_never_overwrites_copy_that_is_already_there(): void
    {
        // The version of this seeder that shipped for months passed its
        // generated title straight into updateOrCreate's update array, so one
        // `db:seed` would have replaced every title somebody wrote.
        $category = Category::firstOrCreate(
            ['slug' => 'news-consoles'],
            ['name' => 'Consoles', 'type' => 'news'],
        );

        PageSeo::updateOrCreate(
            ['page_path' => $category->seoPagePath()],
            [
                'page_name' => 'Consoles',
                'meta_title' => 'Console News | PS5, Xbox and Switch',
            ],
        );

        $this->seed(CategorySeoSeeder::class);

        $this->assertSame(
            'Console News | PS5, Xbox and Switch',
            PageSeo::where('page_path', '/news/consoles')->value('meta_title'),
        );
    }

    public function test_the_seeder_writes_to_the_path_the_page_is_served_at(): void
    {
        Category::firstOrCreate(
            ['slug' => 'tech-benchmarks'],
            ['name' => 'Benchmarks', 'type' => 'tech'],
        );

        $this->seed(CategorySeoSeeder::class);

        // Not /hardware/tech-benchmarks, which is where it used to land and is
        // not a page.
        $this->assertTrue(PageSeo::where('page_path', '/hardware/benchmarks')->exists());
        $this->assertFalse(PageSeo::where('page_path', '/hardware/tech-benchmarks')->exists());
    }

    public function test_a_section_row_does_not_repeat_its_own_name(): void
    {
        Category::firstOrCreate(['slug' => 'news'], ['name' => 'News', 'type' => 'news']);

        // The seeder only fills gaps, so clear the row the other seeders leave
        // behind — the wording under test is the one it writes from scratch.
        PageSeo::where('page_path', '/news')->delete();

        $this->seed(CategorySeoSeeder::class);

        // "News News & Updates" is what the old template produced here.
        $this->assertSame('News | TechPlay', PageSeo::where('page_path', '/news')->value('meta_title'));
    }

    public function test_the_admin_tab_reaches_the_row_the_page_reads(): void
    {
        // The whole point of the mapping: what the SEO tab saves under is what
        // /news/gaming asks the API for.
        // firstOrCreate, not create: the seeders already ship this category, and
        // the mapping is the thing under test either way.
        $category = Category::firstOrCreate(
            ['slug' => 'news-gaming'],
            ['name' => 'Gaming', 'type' => 'news'],
        );

        PageSeo::updateOrCreate([
            'page_path' => $category->seoPagePath(),
        ], [
            'page_name' => 'Gaming',
            'meta_title' => 'Gaming News 2026',
        ]);

        $this->getJson('/api/v1/page-seo/'.urlencode('/news/gaming'))
            ->assertOk()
            ->assertJsonPath('meta_title', 'Gaming News 2026');
    }
}
