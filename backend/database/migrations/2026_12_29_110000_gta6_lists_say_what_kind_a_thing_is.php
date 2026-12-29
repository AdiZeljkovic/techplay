<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * The vehicle and weapon lists had a class column nobody had filled, so 121 vehicles could only be scrolled through.
 * Only empty ones are filled: what the admin has set stays. The Oceanic and the speargun are left out on purpose,
 * because nothing we hold says what they are.
 */
return new class extends Migration
{
    private const VEHICLES = [
        'Super' => 'furia tempesta zorrusso',
        'Sports' => 'alpha banshee blista-compact buffalo carbonizzare cheetah-1995 cheetah-classic comet-retro-custom comet-s2-cabrio coquette coquette-d10 cypher elegy-retro-custom futo growler jugular omnis-e-gt paragon-r penumbra sentinel-classic sugoi vectre',
        'Muscle' => 'buccaneer buccaneer-custom buffalo-stx chino dominator dominator-asp dominator-gtx ganado gauntlet-classic gauntlet-hellfire impaler-lx impaler-sz phoenix ruiner sabre-turbo slamvan tulip-m-100 vigero-zx-convertible',
        'Sedan' => 'emperor intruder pmp-700 primo stanier-1955 tailgater',
        'Coupe' => 'sentinel-xs',
        'SUV' => 'aleutian astron baller-ii dubsta granger granger-3600lx jubilee landstalker-xl novak rebla-gts toros',
        'Off-Road' => 'blazer caracara dominator-buggy-1967 hellion liberator mesa outlaw rebel sandking-xl',
        'Pickup' => 'bison bobcat-xl caracara-4x4 contender yosemite-1500',
        'Motorcycle' => 'alvino-v1 avarus carbon-rs double-t manchez sanchez sovereign zombie-chopper',
        'Bicycle' => 'cruiser',
        'Boat' => 'airboat-09 airboat-fanboat crest-kayak dinghy-2-seater lure-predator marquis seashark squalo',
        'Aircraft' => 'blimp dodo duster jet mammatus',
        'Helicopter' => 'buzzard-attack-chopper maverick',
        'Van' => 'boxville burrito journey rumpo',
        'Commercial' => 'bus dashound freight-train mule packer phantom rental-shuttle-bus rubble',
        'Utility' => 'tow-truck-small',
        'Emergency' => 'police-buffalo-cruiser police-buffalo-stx-pursuit police-gauntlet-interceptor police-interceptor-cruiser police-maverick police-riot police-stanier-le-cruiser sheriff-suv',
    ];

    private const WEAPONS = [
        'Pistol' => 'girardi-es9 heavy-pistol klose-k17 little-morgan mustang-357-revolver pistol revolver-hawk',
        'SMG' => 'compact-smg micro-smg smg',
        'Rifle' => 'assault-rifle carbine-rifle carbine-rifle-mk-ii service-carbine',
        'Shotgun' => 'double-barrel-shotgun pump-action-shotgun',
        'Sniper' => 'assault-sniper bolt-action-sniper hunter-sniper',
        'Heavy' => 'combat-mg grenade-launcher rpg',
        'Thrown' => 'ball flash-grenade golf-ball grenade molotov smoke-grenade tear-gas',
        'Melee' => 'baseball-bat crowbar golf-club knife pool-cue unarmed',
    ];

    public function up(): void
    {
        $this->fill('gta6_vehicles', 'vehicle_class', self::VEHICLES);
        $this->fill('gta6_weapons', 'weapon_type', self::WEAPONS);

        // Brian Heder's profile opens with the menu of the page it was copied from; the profile itself starts under "About"
        $text = DB::table('gta6_characters')->where('slug', 'brian-heder')->value('description');
        $about = "About Brian Heder\n";
        if (is_string($text) && str_contains($text, 'Jump through Brian Heder data')) {
            $text = str_replace("\r\n", "\n", $text);
            DB::table('gta6_characters')->where('slug', 'brian-heder')->update(['description' => trim(substr($text, strpos($text, $about) + strlen($about)))]);
            Cache::forget('gta6.character.brian-heder');
        }

        Cache::forget('gta6.vehicles.'.md5(serialize(['search' => null, 'class' => null])));
        Cache::forget('gta6.weapons.'.md5(serialize(['search' => null, 'type' => null])));
        Cache::forget('gta6.vehicles.classes');
        Cache::forget('gta6.weapons.types');
    }

    /** What was filled cannot be told from what the admin set since */
    public function down(): void {}

    private function fill(string $table, string $column, array $kinds): void
    {
        foreach ($kinds as $kind => $slugs) {
            DB::table($table)->whereNull($column)->whereIn('slug', explode(' ', $slugs))->update([$column => $kind]);
        }
    }
};
