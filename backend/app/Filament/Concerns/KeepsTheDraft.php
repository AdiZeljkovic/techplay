<?php

namespace App\Filament\Concerns;

use App\Filament\Components\Desk;
use App\Models\PieceDraft;
use App\Services\PiecePreview;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\CreateRecord;
use Filament\Support\Components\Attributes\Exposed;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;
use Livewire\Attributes\Locked;
use Livewire\Attributes\Renderless;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;

/**
 * Nothing typed here is lost, and it can be seen on the site before it is out.
 *
 * The browser sends what is in the form every few seconds to a route of its own
 * (KeptDraftController), not through Livewire: a Livewire request would hand
 * the editor its text back while somebody is typing in it, and would hold up
 * the next button they press.
 */
trait KeepsTheDraft
{
    /** What this visit to the screen is kept under. */
    #[Locked]
    public string $keepAs = '';

    /** @var array<int, array{token: string, title: string, when: string, older: bool}> what was left unsaved earlier */
    #[Locked]
    public array $kept = [];

    public function mountKeepsTheDraft(): void
    {
        $this->keepAs = Str::random(40);

        $saved = $this->pieceId() === null ? null : $this->getRecord()->updated_at;

        $this->kept = $this->drafts()
            ->latest('updated_at')
            ->limit(3)
            ->get(['id', 'token', 'title', 'updated_at'])
            ->map(fn (PieceDraft $draft): array => [
                'token' => $draft->token,
                'title' => $draft->title ?: 'No headline yet',
                'when' => $draft->updated_at->isToday() ? 'today at '.$draft->updated_at->format('H:i') : $draft->updated_at->format('j M, H:i'),
                // Saved since, here or by somebody else: both may hold something.
                'older' => $saved !== null && $saved->gt($draft->updated_at),
            ])
            ->all();
    }

    public function keepKind(): string
    {
        return (string) array_key_first(array_filter(
            Desk::all(),
            fn (array $desk): bool => $desk['resource'] === static::getResource(),
        ));
    }

    public function pieceId(): ?int
    {
        return $this instanceof CreateRecord ? null : (int) $this->getRecord()->getKey();
    }

    /** Puts the kept text back into the form. It is still unsaved. */
    #[Exposed]
    public function continueDraft(string $token): void
    {
        $draft = $this->drafts()->where('token', $token)->first();

        if ($draft === null) {
            $this->kept = [];

            return;
        }

        $state = TemporaryUploadedFile::unserializeFromLivewireRequest($draft->state);
        $data = Arr::only($state['data'] ?? [], array_keys($this->data ?? []));

        /*
         * Whether the piece is out is not part of the text. A draft kept in the
         * morning, continued after somebody published the piece at noon, would
         * have taken it off the site again on the first save.
         */
        if ($this->pieceId() !== null) {
            unset($data['status'], $data['published_at']);
        }

        $this->data = [...$this->data, ...$data];

        if ($this->pieceId() === null) {
            $this->dateAtOpen = $state['opened'] ?? $this->data['published_at'] ?? null;
        }

        // Pictures put into the text and never saved, for as long as the server still holds them.
        foreach ((array) ($state['files']['data'] ?? []) as $field => $files) {
            $this->componentFileAttachments['data'][$field] = $files;
        }

        $this->keepAs = $draft->token;
        $this->kept = [];

        Notification::make()->success()->title('Your text is back')->body('It is not saved yet.')->send();
    }

    #[Exposed]
    public function throwDraftAway(string $token): void
    {
        $this->drafts()->where('token', $token)->delete();
        $this->kept = array_values(array_filter($this->kept, fn (array $row): bool => $row['token'] !== $token));
    }

    /** The address of the preview of exactly what is on the screen, saved or not. */
    #[Exposed]
    #[Renderless]
    public function previewAddress(): string
    {
        $key = PiecePreview::put($this->keepKind(), $this->form->getStateSnapshot(), $this->pieceId());

        return route('filament.admin.preview', ['key' => $key], absolute: false);
    }

    protected function afterCreate(): void
    {
        $this->forgetDraft();
    }

    protected function afterSave(): void
    {
        $this->forgetDraft();
    }

    private function forgetDraft(): void
    {
        PieceDraft::close($this->keepAs);
        $this->keepAs = Str::random(40);
    }

    private function drafts()
    {
        return PieceDraft::query()->for((int) auth()->id(), $this->keepKind(), $this->pieceId());
    }
}
