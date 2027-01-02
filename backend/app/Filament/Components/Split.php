<?php

namespace App\Filament\Components;

use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Schema;

/**
 * A form the way the article editor is laid out: what the thing is on the
 * left, two thirds wide, and what is decided about it on the right.
 *
 * Most screens were fields straight on the page, in whatever order the columns
 * were added to the table. On a wide monitor a three-letter code got a box a
 * metre long.
 */
class Split
{
    /**
     * @param  array<int, Component>  $main
     * @param  array<int, Component>  $side
     */
    public static function of(Schema $schema, array $main, array $side): Schema
    {
        return $schema
            ->columns(['default' => 1, 'lg' => 3])
            ->components([
                Group::make()->schema($main)->columnSpan(['default' => 1, 'lg' => 2]),
                Group::make()->schema($side)->columnSpan(['default' => 1, 'lg' => 1]),
            ]);
    }
}
