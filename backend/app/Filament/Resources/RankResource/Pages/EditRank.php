<?php

namespace App\Filament\Resources\RankResource\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\RankResource;
use App\Models\Rank;
use App\Services\RankLadder;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Support\Str;

class EditRank extends EditRecord
{
    use OpensOneRecord;

    protected static string $resource = RankResource::class;

    public function getSubheading(): string
    {
        $members = $this->rank()->users()->count();

        return number_format($members).' '.Str::plural('member', $members).' on this rank.';
    }

    protected function kept(): ?string
    {
        return RankResource::isFirst($this->rank())
            ? 'This is the rank everybody starts on, so it cannot be deleted. Its name and badge can be changed.'
            : null;
    }

    protected function loss(): string
    {
        return 'Everybody on it goes to the rank below, and keeps their XP.';
    }

    protected function afterDelete(): void
    {
        app(RankLadder::class)->reseat();
    }

    protected function afterSave(): void
    {
        app(RankLadder::class)->reseat();
    }

    private function rank(): Rank
    {
        /** @var Rank */
        return $this->getRecord();
    }
}
