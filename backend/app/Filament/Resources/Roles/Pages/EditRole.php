<?php

namespace App\Filament\Resources\Roles\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\Roles\RoleResource;
use Filament\Resources\Pages\EditRecord;
use Spatie\Permission\PermissionRegistrar;

class EditRole extends EditRecord
{
    use OpensOneRecord;

    protected static string $resource = RoleResource::class;

    public function getHeading(): string
    {
        return $this->getRecord()->name;
    }

    protected function kept(): ?string
    {
        return match (true) {
            RoleResource::isFixed($this->getRecord()) => 'The site looks for this role by name, so it cannot be deleted.',
            $this->getRecord()->users()->exists() => 'Somebody has this role. Give them another one first.',
            default => null,
        };
    }

    protected function loss(): string
    {
        return 'Nobody has this role.';
    }

    /** What a role allows is remembered for a day. */
    protected function afterSave(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
