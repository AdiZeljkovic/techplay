<?php

namespace Tests\Feature;

use App\Filament\Resources\Redirects\Pages\CreateRedirect;
use App\Models\Article;
use App\Models\Category;
use App\Models\Redirect;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Two published articles could not be opened: the title was changed and changed
 * back, and the old and the new address each sent the reader to the other.
 */
class RedirectsNeverHideAnArticleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // A migration puts one in of its own.
        Redirect::query()->delete();
    }

    private function article(string $slug, string $type = 'news', string $status = 'published'): Article
    {
        $category = Category::firstOrCreate(['slug' => $type.'-root'], ['name' => $type, 'type' => $type]);

        return Article::factory()->create([
            'slug' => $slug, 'author_id' => User::factory()->create()->id, 'category_id' => $category->id, 'status' => $status, 'published_at' => now()->subDay(),
        ]);
    }

    /** @return list<string> */
    private function sources(): array
    {
        return collect($this->getJson('/api/v1/redirects')->assertOk()->json())->pluck('source_url')->all();
    }

    public function test_a_title_changed_and_changed_back_still_opens(): void
    {
        $this->article('free-on-gog');
        Redirect::create(['source_url' => '/news/free-on-gog', 'target_url' => '/news/claimed-on-gog', 'status_code' => 301, 'is_active' => true]);
        Redirect::create(['source_url' => '/news/claimed-on-gog', 'target_url' => '/news/free-on-gog', 'status_code' => 301, 'is_active' => true]);

        $this->assertSame(['/news/claimed-on-gog'], $this->sources());
    }

    public function test_a_hardware_article_is_known_by_its_own_address(): void
    {
        $this->article('a-mouse', 'tech');
        $this->article('a-draft', 'news', 'draft');

        $this->assertSame(['/hardware/a-mouse'], Redirect::addressesInUse(['/hardware/a-mouse', '/news/a-mouse', '/news/a-draft', '/gw2/goals']));
    }

    public function test_a_circle_is_left_out_and_a_chain_is_kept(): void
    {
        foreach ([['/a', '/b'], ['/b', '/c'], ['/c', '/a'], ['/into-it', '/a'], ['/old', '/older'], ['/older', '/news']] as [$from, $to]) {
            Redirect::create(['source_url' => $from, 'target_url' => $to, 'status_code' => 301, 'is_active' => true]);
        }

        $this->assertSame(['/old', '/older'], $this->sources());
    }

    public function test_the_admin_refuses_one_in_front_of_a_published_article(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        $admin = User::factory()->create();
        $admin->assignRole('Super Admin');
        $this->actingAs($admin->fresh());
        Filament::setCurrentPanel(Filament::getPanel('admin'));

        $this->article('free-on-gog');

        Livewire::test(CreateRedirect::class)
            ->fillForm(['source_url' => '/news/free-on-gog', 'target_url' => '/news/elsewhere', 'status_code' => 301])
            ->call('create')
            ->assertHasFormErrors(['source_url']);

        Livewire::test(CreateRedirect::class)
            ->fillForm(['source_url' => '/news/an-old-address', 'target_url' => '/news/free-on-gog', 'status_code' => 301])
            ->call('create')
            ->assertHasNoFormErrors();
    }
}
