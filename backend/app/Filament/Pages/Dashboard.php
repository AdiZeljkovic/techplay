<?php

namespace App\Filament\Pages;

use App\Filament\Widgets\NewsroomConsole;
use Filament\Pages\Dashboard as BaseDashboard;

/**
 * The first screen after signing in.
 *
 * One rule: everything here should change what you do next. `NewsroomConsole`
 * carries what leads the homepage, how the four sections stand, what is read and
 * what readers say, with `RecentContent` inside it for the latest pieces. New
 * articles are started from "Write" in the top bar, which is on every page.
 */
class Dashboard extends BaseDashboard
{
    /** One column: each widget lays out its own. */
    public function getColumns(): int|array
    {
        return 1;
    }

    public function getWidgets(): array
    {
        return [
            NewsroomConsole::class,
        ];
    }
}
