<?php

namespace App\Filament\Resources\UserResource\Pages;

use App\Filament\Resources\UserResource;
use Filament\Resources\Pages\CreateRecord;
use Illuminate\Database\Eloquent\Model;

class CreateUser extends CreateRecord
{
    protected static string $resource = UserResource::class;

    public function getSubheading(): string
    {
        return 'For somebody joining the team. Readers open their own accounts on the site.';
    }

    /**
     * An account that can be used straight away.
     *
     * The form never asked for a username, so what it made had no profile and no
     * name on anything it wrote; and nothing confirmed the address, without
     * which the site refuses the sign-in.
     */
    protected function handleRecordCreation(array $data): Model
    {
        $member = new (static::getModel())([
            ...$data,
            'name' => ($data['name'] ?? null) ?: $data['username'],
        ]);

        $member->forceFill(['email_verified_at' => now()])->save();

        return $member;
    }
}
