<?php

namespace Tests\Feature;

use App\Exceptions\AlreadyDrawn;
use App\Filament\Resources\NewsResource\Pages\EditNews;
use App\Filament\Resources\NewsResource\Pages\ListNews;
use App\Filament\Resources\UserResource\Pages\EditUser;
use App\Models\Article;
use App\Models\Category;
use App\Models\Giveaway;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\Testing\TestAction;
use Filament\Facades\Filament;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/** Doors of the panel that stood open: found in the review of 2 January 2027. */
class AdminGuardsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    private function staff(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user;
    }

    public function test_only_who_may_delete_articles_can_delete_them_by_the_dozen(): void
    {
        $root = Category::create(['name' => 'News root', 'slug' => 'news-root', 'type' => 'news']);
        $leaf = Category::create(['name' => 'Gaming', 'slug' => 'gaming-leaf', 'type' => 'news', 'parent_id' => $root->id]);

        foreach (['Moderator' => false, 'Journalist' => false, 'Editor' => false, 'Editor-in-Chief' => true] as $role => $may) {
            $story = Article::factory()->create(['author_id' => User::factory()->create()->id, 'category_id' => $leaf->id, 'status' => 'draft']);
            $this->actingAs($this->staff($role));

            rescue(fn () => Livewire::test(ListNews::class)
                ->call('loadTable')
                ->set('activeTab', 'draft')
                ->selectTableRecords([$story->id])
                ->callAction(TestAction::make(DeleteBulkAction::class)->table()->bulk()), report: false);

            $this->assertSame(! $may, Article::whereKey($story->id)->exists(), $role);
        }
    }

    /** Filament takes a question the policy cannot answer for permission. */
    public function test_every_screen_has_a_rule_for_everything_filament_can_ask(): void
    {
        $questions = ['viewAny', 'view', 'create', 'update', 'delete', 'deleteAny', 'restore', 'restoreAny', 'forceDelete', 'forceDeleteAny', 'replicate', 'reorder'];

        foreach (Filament::getPanel('admin')->getResources() as $screen) {
            $policy = Gate::getPolicyFor($screen::getModel());

            $this->assertNotNull($policy, $screen);
            $this->assertSame([], array_filter($questions, fn (string $question): bool => ! method_exists($policy, $question)), $screen);
        }
    }

    public function test_a_ban_shuts_the_panel_too(): void
    {
        $editor = $this->staff('Editor');
        $this->actingAs($editor)->get('/admin')->assertOk();

        $editor->forceFill(['is_banned' => true])->save();
        $this->actingAs($editor->fresh())->get('/admin')->assertForbidden();

        $editor->forceFill(['is_banned' => false, 'banned_until' => now()->addDay()])->save();
        $this->actingAs($editor->fresh())->get('/admin')->assertForbidden();
    }

    public function test_nobody_can_ban_themselves_out_of_the_panel(): void
    {
        $owner = $this->staff('Super Admin');
        $member = User::factory()->create();
        $this->actingAs($owner);

        Livewire::test(EditUser::class, ['record' => $owner->getRouteKey()])->assertFormFieldHidden('is_banned');
        Livewire::test(EditUser::class, ['record' => $member->getRouteKey()])->assertFormFieldVisible('is_banned');
    }

    public function test_a_new_password_signs_the_member_out_everywhere(): void
    {
        $member = User::factory()->create(['name' => 'Member']);
        $member->createToken('phone');
        $this->actingAs($this->staff('Super Admin'));

        $form = Livewire::test(EditUser::class, ['record' => $member->getRouteKey()]);

        $form->fillForm(['bio' => 'Writes about strategy games.'])->call('save')->assertHasNoFormErrors();
        $this->assertSame(1, $member->tokens()->count(), 'an ordinary change signs nobody out');

        $form->fillForm(['password' => 'a-brand-new-password'])->call('save')->assertHasNoFormErrors();
        $this->assertSame(0, $member->tokens()->count());
    }

    public function test_a_second_draw_changes_nothing(): void
    {
        [$first, $second] = User::factory()->count(2)->create();
        $giveaway = Giveaway::create(['title' => 'A trial prize', 'slug' => 'a-trial-prize', 'description' => 'One copy.', 'prize_name' => 'A game', 'created_by' => $first->id, 'status' => 'active', 'starts_at' => now()->subWeek(), 'ends_at' => now()->subDay()]);

        $this->assertTrue($giveaway->nameWinner($first->id)->is($first));

        try {
            $giveaway->nameWinner($second->id);
            $this->fail('the second winner was taken');
        } catch (AlreadyDrawn) {
            $this->assertSame($first->id, $giveaway->fresh()->winner_id);
        }
    }

    /** One render asked who else uses the phrase five to sixteen times. */
    public function test_the_writing_screen_asks_each_question_once(): void
    {
        $root = Category::create(['name' => 'News root', 'slug' => 'news-root', 'type' => 'news']);
        $leaf = Category::create(['name' => 'Gaming', 'slug' => 'gaming-leaf', 'type' => 'news', 'parent_id' => $root->id]);
        $editor = $this->staff('Super Admin');
        $stories = Article::factory()->count(3)->create(['author_id' => $editor->id, 'category_id' => $leaf->id, 'focus_keyword' => 'gta 6 release date']);
        $this->actingAs($editor);

        $asked = [];
        DB::listen(function (QueryExecuted $query) use (&$asked): void {
            $asked[] = $query->sql;
        });

        Livewire::test(EditNews::class, ['record' => $stories[0]->getRouteKey()])->assertOk();

        $this->assertCount(2, array_filter($asked, fn (string $sql): bool => str_contains($sql, 'lower(trim(focus_keyword))')), 'articles once and guides once');
        $this->assertLessThan(40, count($asked));
    }
}
