<?php

namespace Tests\Feature;

use App\Filament\Resources\GameResource;
use App\Filament\Resources\GameResource\Pages\ListGames;
use App\Filament\Resources\QuestResource\Pages\ListQuests;
use App\Models\User;
use Croustibat\FilamentJobsMonitor\Models\QueueMonitor;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Gate;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Gaps found by introspecting all 38 lists at once — what each one offers by
 * way of search, sorting, filters and authorisation — rather than by opening
 * them one at a time.
 */
class PanelToolingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $admin = User::factory()->create();
        $admin->assignRole('Super Admin');
        $this->actingAs($admin->fresh());

        Filament::setCurrentPanel(Filament::getPanel('admin'));
    }

    /**
     * Forty-two quests over seven columns and not one of them could be ordered
     * by anything — so "which quest pays the most" had no answer on the screen
     * that lists quests.
     */
    public function test_the_quest_list_can_be_ordered(): void
    {
        // Through the page, not a hand-built table: the page is what a browser
        // gets, and building a Filament table outside one means implementing a
        // contract just to ask a question about a column.
        $columns = Livewire::test(ListQuests::class)->instance()->getTable()->getColumns();

        $sortable = array_filter($columns, fn ($column) => $column->isSortable());

        $this->assertGreaterThanOrEqual(3, count($sortable), 'the quest list must be orderable');
    }

    /**
     * A group the panel does not list still draws, at the very bottom: Jobs sat
     * there alone under "Settings" for months.
     */
    public function test_every_menu_entry_is_in_a_listed_group(): void
    {
        $panel = Filament::getPanel('admin');
        $listed = array_map(fn ($group) => is_string($group) ? $group : $group->getLabel(), array_values($panel->getNavigationGroups()));

        $stray = [];

        foreach ([...$panel->getResources(), ...$panel->getPages()] as $entry) {
            $group = $entry::getNavigationGroup();

            if ($group !== null && $entry::shouldRegisterNavigation() && ! in_array($group, $listed, true)) {
                $stray[] = $entry.' => '.$group;
            }
        }

        $this->assertSame([], $stray);
    }

    /**
     * What is edited in code has no screen here. The owner asked for the help
     * centre, the GTA 6 hub, the Guild Wars 2 tool and the traffic page to go.
     */
    public function test_the_panel_does_not_carry_what_is_edited_in_code(): void
    {
        $panel = Filament::getPanel('admin');

        $back = array_filter(
            [...$panel->getResources(), ...$panel->getPages()],
            fn (string $entry) => preg_match('/^(Gta6|Gw2|Help|Analytics)/', class_basename($entry)) === 1,
        );

        $this->assertSame([], array_values($back));
    }

    /**
     * The Jobs Monitor arrived with the plugin and was the last model in the     * panel with no policy. Filament allows everything for an unmapped model,
     * and that list carries two bulk actions over the only record of what
     * failed and why.
     */
    public function test_the_job_monitor_is_behind_a_policy(): void
    {
        $this->assertNotNull(
            Gate::getPolicyFor(QueueMonitor::class),
            'every model with a list in the panel needs a policy',
        );
    }

    /**
     * Every model behind a list, in fact — this is the check that found the
     * one above.
     */
    public function test_no_list_in_the_panel_is_left_unmapped(): void
    {
        $unmapped = [];

        foreach (Filament::getResources() as $resource) {
            if (! isset($resource::getPages()['index'])) {
                continue;
            }

            if (! Gate::getPolicyFor($resource::getModel())) {
                $unmapped[] = $resource::getNavigationLabel();
            }
        }

        $this->assertSame([], $unmapped);
    }

    /**
     * The platform filter runs through `@> ARRAY[?]::text[]`, which is what
     * `games_platforms_gin` answers — written as a `LIKE` against the array's
     * text form it would read all 332,455 rows instead.
     *
     * The query itself cannot run here: `platforms` is a PostgreSQL `text[]`
     * and the suite runs on SQLite, which has neither the type nor the
     * operator. So this checks the two things that are checkable — that the
     * filter is registered, and that it is written the way the index can
     * answer — and skips the rest rather than pretending.
     */
    public function test_the_games_list_offers_a_platform_filter(): void
    {
        $filters = Livewire::test(ListGames::class)->instance()->getTable()->getFilters();

        $this->assertArrayHasKey('platform', $filters);
        $this->assertArrayHasKey('missing', $filters);

        $source = file_get_contents((new \ReflectionClass(GameResource::class))->getFileName());

        $this->assertStringContainsString('platforms @> ARRAY[?]::text[]', $source);
    }

    /**
     * Filament hands a filter its query by the parameter's name. Called `$q`,
     * the closure was given a new, empty builder instead, and the filter ran
     * without an error and changed nothing: the platform filter on 332,455
     * games never filtered one of them.
     */
    public function test_a_filter_names_its_query_the_way_filament_hands_it_over(): void
    {
        foreach (File::allFiles(app_path('Filament')) as $file) {
            $this->assertDoesNotMatchRegularExpression(
                '/->(query|modifyQueryUsing)\(\s*fn \((\??Builder )?\$(?!query\b|record\b|data\b)\w+/',
                $file->getContents(),
                $file->getFilename(),
            );
        }
    }
}
