<?php

namespace App\Filament\Resources\UserResource\Pages;

use App\Filament\Resources\UserResource;
use App\Models\User;
use App\Services\AccountCloser;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Database\Eloquent\Model;

class EditUser extends EditRecord
{
    protected static string $resource = UserResource::class;

    public function getHeading(): string
    {
        return $this->member()->display_name ?: (string) $this->member()->username;
    }

    /**
     * Closing instead of deleting.
     *
     * Deleting took the row, and with it everything that points at it: an
     * author's articles, a member's comments out of the middle of other
     * people's threads. Nobody who has published here can be closed at all;
     * taking their role away is what ends their work.
     */
    protected function getHeaderActions(): array
    {
        return [
            Action::make('onSite')
                ->label('View profile')
                ->icon('heroicon-o-arrow-top-right-on-square')
                ->color('gray')
                ->url(fn (): ?string => UserResource::siteUrl($this->member()), shouldOpenInNewTab: true)
                ->visible(fn (): bool => UserResource::siteUrl($this->member()) !== null),

            ActionGroup::make([
                Action::make('close')
                    ->label('Close account')
                    ->icon('heroicon-o-trash')
                    ->color('danger')
                    ->requiresConfirmation()
                    ->modalHeading('Close this account')
                    ->modalDescription(fn (): string => $this->wrote()
                        ? 'This cannot be done: '.$this->wrote().' of our pieces are signed by this account, and they would be left without an author. To end somebody\'s work here, take their role away and give the account a new password.'
                        : 'The name, e-mail, pictures, linked accounts and password are erased, and nobody can sign in to it again. Comments, lists and ratings stay, signed "deleted_user_'.$this->member()->id.'". This cannot be undone.')
                    ->modalSubmitActionLabel('Close account')
                    ->modalSubmitAction(fn (Action $action): Action|bool => $this->wrote() ? false : $action)
                    ->visible(fn (): bool => (bool) auth()->user()?->can('delete', $this->member())
                        && ! $this->member()->is(auth()->user())
                        && ! AccountCloser::isClosed($this->member()))
                    ->action(function (AccountCloser $closer): void {
                        if ($this->wrote()) {
                            return;
                        }

                        $this->member()->syncRoles([]);
                        $closer->close($this->member());

                        Notification::make()->title('The account is closed')->success()->send();
                        $this->redirect(UserResource::getUrl('index'));
                    }),
            ])->color('gray'),
        ];
    }

    private function wrote(): int
    {
        return app(AccountCloser::class)->wrote($this->member());
    }

    private function member(): User
    {
        /** @var User */
        return $this->getRecord();
    }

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

        $record = parent::handleRecordUpdate($record, array_diff_key($data, array_flip(self::BAN)));

        // A new password is given to somebody whose old one is known to another,
        // who may be signed in with it on the site right now.
        if ($record->wasChanged('password')) {
            $record->tokens()->delete();
        }

        return $record;
    }
}
