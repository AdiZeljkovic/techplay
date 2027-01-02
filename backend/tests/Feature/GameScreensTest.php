<?php

namespace Tests\Feature;

use App\Filament\Pages\ReleaseCalendar;
use App\Filament\Resources\GameRatingResource\Pages\EditGameRating;
use App\Filament\Resources\GameRatingResource\Pages\ListGameRatings;
use App\Filament\Resources\GameResource;
use App\Filament\Resources\GameResource\Pages\CreateGame;
use App\Filament\Resources\GameResource\Pages\EditGame;
use App\Filament\Resources\GameResource\Pages\ListGames;
use App\Models\Game;
use App\Models\GameRating;
use App\Models\GameStoreLink;
use App\Models\User;
use App\Services\Releases\TitleNormalizer;
use Database\Seeders\RolesAndPermissionsSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * The Game Database screens: that saving a game changes what was changed on the
 * screen and nothing else, and that the lists answer what they are asked.
 */
class GameScreensTest extends TestCase
{
    use RefreshDatabase;

    private const SHOT = ['image' => 'https://pics.example/one.jpg', 'width' => 640, 'height' => 400, 'thumbnail_image' => 'https://pics.example/one-s.jpg'];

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
    }

    private function game(array $with = []): Game
    {
        static $n = 0;
        $n++;

        return Game::create([
            'name' => 'Quake',
            'slug' => 'quake-'.$n,
            'description' => 'A fast first-person shooter in a dark world of castles, and of the things that live there.',
            'released' => '1996-06-22',
            'release_precision' => 'day',
            'rating' => 8.43,
            'cover_url' => 'https://pics.example/cover.jpg',
            'website' => 'https://quake.example',
            'developers' => ['id Software, Inc.'],
            'publishers' => ['GT Interactive'],
            'genres' => ['Shooter'],
            'platforms' => ['PC'],
            'tags' => ['Gothic'],
            'screenshots' => [self::SHOT],
            'videos' => ['https://www.youtube.com/watch?v=aaaaaaaaaaa'],
            'critic_scores' => ['opencritic' => ['miss' => true]],
            ...$with,
        ]);
    }

    public function test_the_form_opens_with_the_whole_game_and_an_untouched_save_changes_nothing(): void
    {
        $game = $this->game();
        $before = $game->fresh()->getAttributes();

        Livewire::test(EditGame::class, ['record' => $game->id])
            ->assertSchemaStateSet([
                'description' => $game->description,
                'website' => 'https://quake.example',
                'developers' => ['id Software, Inc.'],
            ])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame($before, $game->fresh()->getAttributes());
    }

    public function test_a_correction_is_kept_from_the_stores_and_can_be_handed_back(): void
    {
        $game = $this->game();

        $form = Livewire::test(EditGame::class, ['record' => $game->id])
            ->fillForm(['released' => '1996-07-31', 'name' => 'Quake Remastered'])
            ->call('save')
            ->assertHasNoFormErrors();

        $game->refresh();
        $this->assertSame('1996-07-31', $game->released->toDateString());
        $this->assertEqualsCanonicalizing(['name', 'released'], $game->locked_fields);
        $this->assertSame('id Software, Inc.', $game->developers[0]);
        $this->assertStringStartsWith('quake-', $game->slug, 'a better name must not move the page');

        $form->fillForm(['locked_fields' => ['name']])->call('save')->assertHasNoFormErrors();
        $this->assertSame(['name'], $game->fresh()->locked_fields);
    }

    public function test_an_old_picture_keeps_its_size_when_a_new_one_is_added(): void
    {
        $game = $this->game();

        Livewire::test(EditGame::class, ['record' => $game->id])
            ->set('data.screenshots', ['a' => ['url' => 'https://pics.example/two.jpg'], 'b' => ['url' => self::SHOT['image']]])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame(['https://pics.example/two.jpg', self::SHOT], $game->fresh()->screenshots);
    }

    public function test_scores_out_of_ten_are_accepted_and_what_lies_beside_them_is_kept(): void
    {
        $game = $this->game();

        $form = Livewire::test(EditGame::class, ['record' => $game->id])
            ->fillForm(['rating' => 9.1, 'critic_scores.opencritic.score' => 86])
            ->call('save')
            ->assertHasNoFormErrors();

        $game->refresh();
        $this->assertSame(9.1, $game->rating);
        $this->assertSame(['score' => 86, 'url' => null, 'tier' => 'Mighty'], $game->critic_scores['opencritic']);

        $form->fillForm(['critic_scores.opencritic.score' => null])->call('save')->assertHasNoFormErrors();
        $this->assertNull($game->fresh()->critic_scores);
    }

    public function test_a_new_game_gets_its_address_from_its_name(): void
    {
        Livewire::test(CreateGame::class)
            ->fillForm(['name' => 'Tropico 7'])
            ->assertSchemaStateSet(['slug' => 'tropico-7'])
            ->fillForm(['released' => '2027-03-04', 'description' => 'An island to run.'])
            ->call('create')
            ->assertHasNoFormErrors();

        $this->assertSame('day', Game::where('slug', 'tropico-7')->value('release_precision'));
    }

    public function test_the_list_finds_by_name_says_what_is_missing_and_dates_no_closer_than_known(): void
    {
        $quake = $this->game();
        $bare = $this->game(['name' => 'Bare Game', 'cover_url' => null, 'screenshots' => [], 'released' => '2031-12-31', 'release_precision' => 'quarter']);

        Livewire::test(ListGames::class)
            ->loadTable()
            ->assertCanSeeTableRecords([$quake, $bare])
            ->assertSee('No cover, pictures')
            ->assertSee('Q4 2031')
            ->searchTable('bare')
            ->assertCanSeeTableRecords([$bare])
            ->assertCanNotSeeTableRecords([$quake])
            ->searchTable('')
            ->filterTable('missing', 'pictures')
            ->assertCanSeeTableRecords([$bare])
            ->assertCanNotSeeTableRecords([$quake]);

        Livewire::test(ListGames::class)
            ->loadTable()
            ->set('activeTab', 'soon')
            ->assertCanSeeTableRecords([$bare])
            ->assertCanNotSeeTableRecords([$quake]);
    }

    public function test_the_game_people_know_comes_first_in_a_search(): void
    {
        $known = $this->game(['name' => 'The Witcher 3']);
        $known->forceFill(['popularity' => 9900])->save();
        $pack = $this->game(['name' => 'The Witcher 3 Voice Pack']);

        Livewire::test(ListGames::class)
            ->loadTable()
            ->searchTable('witcher')
            ->assertCanSeeTableRecords([$known, $pack], inOrder: true);

        $this->assertSame('The Witcher 3', GameResource::getGlobalSearchResults('witcher')->first()->title);
    }

    public function test_two_games_are_told_apart_or_made_one_and_the_shelf_moves(): void
    {
        $key = app(TitleNormalizer::class);

        foreach ([['steam', 'Outcast Reborn', '2026-09-04'], ['xbox', 'Outcasts Reborn', '2026-09-06']] as [$store, $name, $day]) {
            $game = $this->game(['name' => $name, 'match_key' => $key->key($name), 'released' => $day]);
            GameStoreLink::create(['game_id' => $game->id, 'store' => $store, 'store_id' => $store]);
            $pair[] = $game;
        }

        $pair[1]->userGames()->create(['user_id' => $this->admin->id, 'status' => 'playing']);

        $page = Livewire::test(ReleaseCalendar::class)
            ->assertOk()
            ->assertSee('Outcasts Reborn')
            ->assertSee('2 days apart, same publisher')
            ->call('same', $pair[0]->id, $pair[1]->id);

        $this->assertNull($pair[1]->fresh());
        $this->assertSame(1, $pair[0]->userGames()->where('user_id', $this->admin->id)->count());
        $page->assertSee('Nothing is waiting');
    }

    public function test_a_rating_says_whose_it_is_and_of_what(): void
    {
        $game = $this->game();
        $rating = GameRating::create([
            'user_id' => $this->admin->id, 'game_id' => $game->id, 'game_slug' => $game->slug, 'rating' => 9, 'review' => 'Still the best.',
        ]);

        Livewire::test(ListGameRatings::class)
            ->loadTable()
            ->assertCanSeeTableRecords([$rating])
            ->assertSee([$this->admin->username, 'Quake', 'Still the best.'])
            ->searchTable('quake')
            ->assertCanSeeTableRecords([$rating]);

        Livewire::test(EditGameRating::class, ['record' => $rating->id])
            ->assertSee('Quake')
            ->fillForm(['rating' => 8])
            ->call('save')
            ->assertHasNoFormErrors();

        $this->assertSame(8, $rating->fresh()->rating);
    }
}
