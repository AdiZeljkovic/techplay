<?php

namespace App\Filament\Resources\AchievementResource\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\AchievementResource;
use App\Models\Achievement;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Support\Str;

class EditAchievement extends EditRecord
{
    use OpensOneRecord;

    protected static string $resource = AchievementResource::class;

    public function getSubheading(): string
    {
        $members = $this->earned();

        return $members ? 'Earned by '.number_format($members).' '.Str::plural('member', $members).'.' : 'Nobody has earned it yet.';
    }

    protected function loss(): string
    {
        $members = $this->earned();

        return $members
            ? 'It is taken from the '.number_format($members).' '.Str::plural('member', $members).' who earned it. "Put away" stops it being given and leaves it with them.'
            : 'Nobody has earned it yet.';
    }

    private function earned(): int
    {
        /** @var Achievement $achievement */
        $achievement = $this->getRecord();

        return $achievement->users()->count();
    }
}
