<?php

namespace Tests\Feature;

use App\Models\Gta6Vehicle;
use App\Models\GtaMapSpot;
use App\Services\Gta6\LeonidaMap;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Tests\TestCase;

class Gta6MapTest extends TestCase
{
    use RefreshDatabase;

    private function spot(array $more = []): array
    {
        return [...['id' => 'safe-001', 'kind' => 'safe', 'x' => 500.5, 'y' => 450.25, 'name' => 'Safe', 'type' => 'Safe', 'description' => 'Behind the counter; Code: 12-34-56'], ...$more];
    }

    public function test_the_map_answers_with_every_pin_and_its_counts(): void
    {
        app(LeonidaMap::class)->store([$this->spot(), $this->spot(['id' => 'card-001', 'kind' => 'card', 'name' => 'Card'])], []);

        $this->getJson('/api/v1/gta6/map')->assertOk()
            ->assertJsonPath('data.counts.safe', 1)
            ->assertJsonPath('data.spots.1.0', 'safe-001')
            ->assertJsonPath('data.spots.1.7', 'Behind the counter; Code: 12-34-56');
        $this->getJson('/api/v1/gta6/map/counts')->assertOk()->assertJsonPath('data.total', 2)->assertJsonMissingPath('data.spots');
    }

    public function test_a_place_in_both_files_is_drawn_once(): void
    {
        $count = app(LeonidaMap::class)->store(
            [$this->spot(['id' => 'shop-001', 'kind' => 'shop', 'name' => 'Stock 305'])],
            [
                $this->spot(['id' => 'L10', 'kind' => 'building', 'name' => 'Stock 305', 'x' => 501]),
                $this->spot(['id' => 'L11', 'kind' => 'hotel', 'name' => 'Ocean View Hotel', 'real_life' => 'Clevelander South Beach']),
                $this->spot(['id' => 'L12', 'kind' => 'shop', 'name' => 'Watkins Auto Parts', 'same_as' => 'shop-001']),
            ],
        );

        // One pin, under the key old links and ticks use
        $this->assertSame(2, $count);
        $this->assertSame(['L10', 'shop'], [GtaMapSpot::where('name', 'Stock 305')->value('key'), GtaMapSpot::where('name', 'Stock 305')->value('kind')]);
        $this->assertSame('Clevelander South Beach', GtaMapSpot::where('key', 'L11')->value('real_place'));
    }

    public function test_text_arrives_plain_and_a_bad_pin_stays_out(): void
    {
        app(LeonidaMap::class)->store([
            $this->spot(['name' => '<b>Safe</b>', 'description' => 'A member reports <script>x</script>a trapdoor. Two members report a code.', 'kind' => 'brand-new']),
            $this->spot(['id' => 'off-map', 'x' => 4000]),
            $this->spot(['id' => 'bad key!']),
        ], []);

        $spot = GtaMapSpot::sole();
        $this->assertSame(['Safe', 'A player reports xa trapdoor. Two players report a code.', 'other'], [$spot->name, $spot->description, $spot->kind]);
    }

    public function test_a_vehicle_knows_how_often_it_is_on_the_map(): void
    {
        $car = fn (string $id, string $name, string $kind = 'vehicle') => $this->spot(['id' => $id, 'kind' => $kind, 'name' => $name, 'x' => 500 + (int) $id]);
        app(LeonidaMap::class)->store([$car('1', 'Ocelot Jugular (garage)'), $car('2', 'JUGULAR'), $car('3', 'Jugulars'), $car('4', 'Jugular', 'shop'), $car('5', 'Fighter Jets')], []);
        foreach (['Jugular' => 'Sports', 'Jet' => null] as $name => $class) {
            Gta6Vehicle::create(['slug' => strtolower($name), 'name' => $name, 'vehicle_class' => $class, 'is_published' => true]);
        }

        // Whole words, and only among vehicles
        $this->getJson('/api/v1/gta6/vehicles')->assertOk()
            ->assertJsonPath('data.0.name', 'Jet')->assertJsonPath('data.0.spots', 0)
            ->assertJsonPath('data.1.spots', 2)->assertJsonPath('data.1.vehicle_class', 'Sports');
    }

    public function test_a_broken_download_changes_nothing(): void
    {
        $map = app(LeonidaMap::class);
        $map->store(array_map(fn ($i) => $this->spot(['id' => "safe-{$i}"]), range(1, 10)), []);

        try {
            $map->store([$this->spot()], []);
            $this->fail('A tenth of the map was accepted.');
        } catch (RuntimeException) {
            $this->assertSame(10, GtaMapSpot::count());
        }
    }

    public function test_the_sync_reads_the_source_and_drops_what_it_dropped(): void
    {
        app(LeonidaMap::class)->store(array_map(fn ($i) => $this->spot(['id' => "safe-{$i}"]), range(1, 5)), []);

        Http::fake([
            LeonidaMap::SOURCE.'/locations.json' => Http::response(array_map(fn ($i) => $this->spot(['id' => "safe-{$i}"]), range(2, 6))),
            LeonidaMap::SOURCE.'/places.json' => Http::response([]),
            '*' => Http::response([]),
        ]);

        $this->artisan('gta6:map-sync')->assertSuccessful();
        $this->assertSame(['safe-2', 'safe-3', 'safe-4', 'safe-5', 'safe-6'], GtaMapSpot::orderBy('key')->pluck('key')->all());
    }
}
