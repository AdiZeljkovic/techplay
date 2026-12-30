<?php

namespace App\Filament\Resources\UserResource\Pages;

use App\Filament\Resources\UserResource;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Database\Eloquent\Model;

class EditUser extends EditRecord
{
    protected static string $resource = UserResource::class;

    /** The three columns of a ban, which no profile update may ever carry. */
    private const BAN = ['is_banned', 'ban_reason', 'banned_until'];

    /**
     * The ban as it stands.
     *
     * All three columns are hidden from serialisation, which is what Filament
     * fills a form from — so this screen always opened showing nobody banned,
     * whatever the table said.
     */
    protected function mutateFormDataBeforeFill(array $data): array
    {
        $member = $this->getRecord();

        return [
            ...$data,
            'is_banned' => (bool) $member->is_banned,
            'ban_reason' => $member->ban_reason,
            'banned_until' => $member->banned_until,
        ];
    }

    /**
     * A ban that is actually written.
     *
     * None of the three is fillable, on purpose: a member's own profile update
     * must never be able to lift a ban. But this screen saves by mass
     * assignment too, so the switch has never done anything — it could be
     * turned on, saved without an error, and the member carried on. Until 30
     * Dec 2026 there was no way to ban anybody from the panel at all.
     */
    protected function handleRecordUpdate(Model $record, array $data): Model
    {
        $banned = (bool) ($data['is_banned'] ?? false);

        $record->forceFill([
            'is_banned' => $banned,
            'ban_reason' => $banned ? ($data['ban_reason'] ?? null) : null,
            'banned_until' => $data['banned_until'] ?? null,
        ]);

        return parent::handleRecordUpdate($record, array_diff_key($data, array_flip(self::BAN)));
    }
}
