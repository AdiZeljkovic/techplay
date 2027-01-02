<?php

namespace Tests\Feature;

use App\Filament\Resources\AchievementResource\Pages\EditAchievement;
use App\Filament\Resources\CategoryResource\Pages\CreateCategory;
use App\Filament\Resources\CategoryResource\Pages\EditCategory;
use App\Filament\Resources\CommentResource\Pages\EditComment;
use App\Filament\Resources\GiveawayResource\Pages\EditGiveaway;
use App\Filament\Resources\GiveawayResource\Pages\ListGiveaways;
use App\Filament\Resources\OrderResource\Pages\EditOrder;
use App\Filament\Resources\OrderResource\Pages\ListOrders;
use App\Filament\Resources\PageSeoResource\Pages\CreatePageSeo;
use App\Filament\Resources\ProductResource\Pages\EditProduct;
use App\Filament\Resources\RankResource\Pages\EditRank;
use App\Filament\Resources\Redirects\Pages\CreateRedirect;
use App\Filament\Resources\ReportResource\Pages\EditReport;
use App\Filament\Resources\ReportResource\Pages\ListReports;
use App\Filament\Resources\Roles\Pages\EditRole;
use App\Filament\Resources\UserResource\Pages\CreateUser;
use App\Filament\Resources\UserResource\Pages\EditUser;
use App\Models\Achievement;
use App\Models\Article;
use App\Models\Category;
use App\Models\Comment;
use App\Models\Giveaway;
use App\Models\GiveawayEntry;
use App\Models\GiveawayPrizeTier;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\PageSeo;
use App\Models\Product;
use App\Models\Rank;
use App\Models\Redirect;
use App\Models\Report;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Actions\DeleteAction;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Livewire\Livewire;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Members, gamification, shop, marketing and system: what the screens of the
 * panel may not lose. Each of these was lost, or could be, before 2 Jan 2027.
 */
class AdminScreensTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        Notification::fake();

        $this->admin = User::factory()->create();
        $this->admin->assignRole('Super Admin');
        $this->actingAs($this->admin->fresh());
        Filament::setCurrentPanel(Filament::getPanel('admin'));
    }

    private function section(string $type = 'news'): Category
    {
        return Category::firstOrCreate(['slug' => $type], ['name' => ucfirst($type), 'type' => $type]);
    }

    private function article(User $author, ?Category $category = null): Article
    {
        static $n = 0;
        $n++;

        return Article::create([
            'title' => 'A piece '.$n,
            'slug' => 'a-piece-'.$n,
            'content' => '<p>Words.</p>',
            'status' => 'published',
            'published_at' => now()->subHour(),
            'author_id' => $author->id,
            'category_id' => ($category ?? $this->section())->id,
        ]);
    }

    private function comment(array $with = []): Comment
    {
        return Comment::create([
            'user_id' => User::factory()->create()->id,
            'commentable_type' => Article::class,
            'commentable_id' => $this->article($this->admin)->id,
            'content' => 'It&#039;s &quot;fine&quot;',
            'status' => 'approved',
            ...$with,
        ]);
    }

    private function giveaway(array $with = []): Giveaway
    {
        return Giveaway::create([
            'title' => 'A keyboard',
            'slug' => 'a-keyboard-x1',
            'prize_name' => 'Keyboard',
            'created_by' => $this->admin->id,
            'starts_at' => now()->subWeek(),
            'ends_at' => now()->subDay(),
            'status' => 'ended',
            'is_public' => true,
            ...$with,
        ]);
    }

    // ── members ──

    public function test_an_author_cannot_be_deleted_by_any_road(): void
    {
        $author = User::factory()->create();
        $piece = $this->article($author);

        $author->delete();
        $this->assertModelExists($author);

        Livewire::test(EditUser::class, ['record' => $author->getRouteKey()])->callAction('close');

        $this->assertNotNull($author->fresh()->email);
        $this->assertSame($author->username, $author->fresh()->username);
        $this->assertModelExists($piece);
    }

    public function test_closing_a_member_erases_who_they_were_and_keeps_what_they_said(): void
    {
        $comment = $this->comment();
        $member = $comment->user;

        Livewire::test(EditUser::class, ['record' => $member->getRouteKey()])->callAction('close');

        $this->assertSame('deleted_user_'.$member->id, $member->fresh()->username);
        $this->assertNotSame($member->email, $member->fresh()->email);
        $this->assertModelExists($comment);
    }

    public function test_somebody_added_to_the_team_can_sign_in(): void
    {
        Livewire::test(CreateUser::class)
            ->fillForm([
                'username' => 'new_writer',
                'display_name' => 'New Writer',
                'email' => 'writer@example.com',
                'password' => 'a-long-Password-9',
                'roles' => [Role::findByName('Journalist')->getKey()],
            ])
            ->call('create')
            ->assertHasNoFormErrors();

        $writer = User::where('username', 'new_writer')->firstOrFail();

        $this->assertNotNull($writer->email_verified_at);
        $this->assertTrue($writer->hasRole('Journalist'));
    }

    public function test_a_name_somebody_has_is_taken_whatever_its_capitals(): void
    {
        User::factory()->create(['username' => 'Buffy']);

        Livewire::test(CreateUser::class)
            ->fillForm(['username' => 'bUFFY', 'email' => 'b@example.com', 'password' => 'a-long-Password-9'])
            ->call('create')
            ->assertHasFormErrors(['username']);
    }

    // ── comments and reports ──

    public function test_a_comment_opens_as_it_was_typed_and_is_kept_as_it_was_kept(): void
    {
        $comment = $this->comment();

        Livewire::test(EditComment::class, ['record' => $comment->getRouteKey()])
            ->assertFormSet(['content' => 'It\'s "fine"'])
            ->call('save')
            ->assertHasNoFormErrors();

        $shown = html_entity_decode($comment->fresh()->content, ENT_QUOTES | ENT_HTML5);

        $this->assertSame('It\'s "fine"', $shown);
        $this->assertStringNotContainsString('&amp;', $comment->fresh()->content);
    }

    public function test_a_report_shows_the_words_and_taking_them_down_answers_every_report_of_them(): void
    {
        $comment = $this->comment(['content' => 'Something nasty']);
        [$first, $second] = [
            Report::create(['user_id' => $this->admin->id, 'reportable_type' => Comment::class, 'reportable_id' => $comment->id, 'reason' => 'Rude', 'status' => 'pending']),
            Report::create(['user_id' => User::factory()->create()->id, 'reportable_type' => Comment::class, 'reportable_id' => $comment->id, 'reason' => 'Spam', 'status' => 'pending']),
        ];

        Livewire::test(ListReports::class)->loadTable()->assertSee('Something nasty');

        Livewire::test(EditReport::class, ['record' => $first->getRouteKey()])
            ->assertSee('Something nasty')
            ->callAction('takeDown');

        $this->assertSame('spam', $comment->fresh()->status);
        $this->assertSame('resolved', $first->fresh()->status);
        $this->assertSame('resolved', $second->fresh()->status);
    }

    // ── gamification ──

    public function test_moving_a_rank_moves_the_members_who_stand_on_it(): void
    {
        $start = Rank::create(['name' => 'Start', 'min_xp' => 0]);
        $next = Rank::create(['name' => 'Next', 'min_xp' => 100]);
        $member = User::factory()->create(['xp' => 150]);
        $member->forceFill(['xp' => 150, 'rank_id' => $next->id])->save();

        Livewire::test(EditRank::class, ['record' => $next->getRouteKey()])
            ->fillForm(['min_xp' => 200])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame($start->id, $member->fresh()->rank_id);

        Livewire::test(EditRank::class, ['record' => $start->getRouteKey()])->callAction(DeleteAction::class);
        $this->assertModelExists($start);
    }

    public function test_an_achievement_can_be_put_away(): void
    {
        $achievement = Achievement::create(['name' => 'First', 'description' => 'One', 'points' => 10, 'criteria_type' => 'comments', 'criteria_value' => 1]);

        Livewire::test(EditAchievement::class, ['record' => $achievement->getRouteKey()])
            ->fillForm(['is_hidden' => true])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertTrue($achievement->fresh()->is_hidden);
    }

    // ── shop ──

    public function test_a_product_keeps_its_address_and_a_sold_one_cannot_be_deleted(): void
    {
        $product = Product::create(['name' => 'Shirt', 'slug' => 'shirt', 'price' => 20, 'stock' => 3, 'is_active' => true]);

        Livewire::test(EditProduct::class, ['record' => $product->getRouteKey()])
            ->fillForm(['name' => 'Black shirt'])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame(['Black shirt', 'shirt'], [$product->fresh()->name, $product->fresh()->slug]);

        $order = Order::create(['user_id' => $this->admin->id, 'status' => 'pending', 'total_price' => 20, 'payment_method' => 'paypal', 'payment_status' => 'paid', 'shipping_address' => 'A street']);
        $item = OrderItem::create(['order_id' => $order->id, 'product_id' => $product->id, 'quantity' => 1, 'price' => 20]);

        Livewire::test(EditProduct::class, ['record' => $product->getRouteKey()])->callAction(DeleteAction::class);

        $this->assertModelExists($product);
        $this->assertModelExists($item);
    }

    public function test_a_refunded_order_opens_and_saves_as_refunded(): void
    {
        $order = Order::create(['user_id' => $this->admin->id, 'status' => 'refunded', 'total_price' => 20, 'payment_method' => 'paypal', 'payment_status' => 'refunded', 'shipping_address' => 'A street']);

        Livewire::test(ListOrders::class)->loadTable()->assertCanSeeTableRecords([$order]);
        Livewire::test(EditOrder::class, ['record' => $order->getRouteKey()])
            ->fillForm(['notes' => 'Given back in full'])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame(['refunded', 'refunded'], [$order->fresh()->status, $order->fresh()->payment_status]);
    }

    // ── giveaways ──

    public function test_a_giveaway_keeps_the_link_people_share(): void
    {
        $giveaway = $this->giveaway(['status' => 'active', 'ends_at' => now()->addWeek()]);

        Livewire::test(EditGiveaway::class, ['record' => $giveaway->getRouteKey()])
            ->fillForm(['title' => 'A better keyboard'])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame(['A better keyboard', 'a-keyboard-x1'], [$giveaway->fresh()->title, $giveaway->fresh()->slug]);
    }

    public function test_a_giveaway_closed_by_hand_can_still_be_drawn_and_only_once(): void
    {
        $giveaway = $this->giveaway();
        $tier = GiveawayPrizeTier::create(['giveaway_id' => $giveaway->id, 'tier_name' => 'First', 'winner_count' => 1, 'min_points' => 0, 'sort_order' => 0]);
        GiveawayEntry::create(['giveaway_id' => $giveaway->id, 'user_id' => User::factory()->create()->id, 'total_points' => 10]);

        Livewire::test(ListGiveaways::class)->loadTable()
            ->assertTableActionVisible('pickWinnersByTiers', $giveaway)
            ->callTableAction('pickWinnersByTiers', $giveaway)
            ->assertTableActionHidden('pickWinnersByTiers', $giveaway->fresh());

        $this->assertSame(1, $tier->winners()->count());
        $this->assertNotNull($giveaway->fresh()->winner_announced_at);
    }

    // ── categories, page SEO, redirects, roles ──

    public function test_a_new_category_stands_in_its_section_and_keeps_its_address_when_renamed(): void
    {
        $section = $this->section('tech');

        Livewire::test(CreateCategory::class)
            ->fillForm(['type' => 'tech'])
            ->fillForm(['name' => 'Mini PCs', 'page_seo_description' => 'Small machines.'])
            ->call('create')
            ->assertHasNoFormErrors();

        $category = Category::where('name', 'Mini PCs')->firstOrFail();

        $this->assertSame(['tech-mini-pcs', $section->id], [$category->slug, $category->parent_id]);
        $this->assertSame('Small machines.', PageSeo::where('page_path', '/hardware/mini-pcs')->value('meta_description'));

        Livewire::test(EditCategory::class, ['record' => $category->getRouteKey()])
            ->fillForm(['name' => 'Small PCs'])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame('tech-mini-pcs', $category->fresh()->slug);
    }

    public function test_a_category_with_articles_and_a_whole_section_cannot_be_deleted(): void
    {
        $section = $this->section();
        $full = Category::create(['name' => 'Full', 'slug' => 'news-full', 'type' => 'news', 'parent_id' => $section->id]);
        $empty = Category::create(['name' => 'Old', 'slug' => 'news-old', 'type' => 'news', 'parent_id' => $section->id]);
        $this->article($this->admin, $full);

        foreach ([$section, $full, $empty] as $category) {
            Livewire::test(EditCategory::class, ['record' => $category->getRouteKey()])->callAction(DeleteAction::class);
        }

        $this->assertModelExists($section);
        $this->assertModelExists($full);
        $this->assertModelMissing($empty);
    }

    public function test_a_long_title_for_google_is_kept_whole(): void
    {
        $title = 'Everything we know about the games coming out in {year} and when';

        Livewire::test(CreatePageSeo::class)
            ->fillForm(['page_path' => '/a-page', 'page_name' => 'A page', 'meta_title' => $title])
            ->call('create')
            ->assertHasNoFormErrors();

        $this->assertSame($title, PageSeo::where('page_path', '/a-page')->value('meta_title'));
    }

    public function test_an_address_is_redirected_once(): void
    {
        Redirect::create(['source_url' => '/old', 'target_url' => '/new', 'status_code' => 301, 'is_active' => true]);

        Livewire::test(CreateRedirect::class)
            ->fillForm(['source_url' => 'old', 'target_url' => '/other', 'status_code' => 301])
            ->call('create')
            ->assertHasFormErrors(['source_url']);

        $this->assertSame(1, Redirect::where('source_url', '/old')->count());
    }

    public function test_a_role_the_site_asks_for_by_name_keeps_it(): void
    {
        $role = Role::findByName('Journalist');

        Livewire::test(EditRole::class, ['record' => $role->getRouteKey()])
            ->assertFormFieldDisabled('name')
            ->fillForm(['name' => 'Writer'])
            ->call('save')
            ->callAction(DeleteAction::class);

        $this->assertSame('Journalist', $role->fresh()?->name);
    }
}
