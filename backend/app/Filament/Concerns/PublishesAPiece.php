<?php

namespace App\Filament\Concerns;

use App\Filament\Components\Desk;
use App\Filament\Components\SeoFields;
use App\Services\SeoCheck;
use Filament\Actions\Action;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\CreateRecord;
use Filament\Support\Enums\Alignment;
use Illuminate\Support\Carbon;
use Illuminate\Support\HtmlString;
use Illuminate\Validation\ValidationException;
use Livewire\Attributes\Locked;

/**
 * Publishing is a button.
 *
 * It was a value in a dropdown in the side column, followed by "Create" under
 * the article. Of the 172 pieces published in the last three months of 2026,
 * 168 went out straight from the screen they were written on, so that is the
 * one thing these screens have to make easy.
 *
 * The button reads the publish date: a date ahead schedules the piece, and a
 * date nobody touched becomes the moment of publishing. It used to stay at the
 * moment the form was opened, so an hour of writing put a story an hour down
 * the list.
 */
trait PublishesAPiece
{
    /** The publish date as the form opened with it. */
    #[Locked]
    public ?string $dateAtOpen = null;

    private bool $wasOut = false;

    /** Away from the text being written. */
    public function getFormActionsAlignment(): string|Alignment
    {
        return Alignment::End;
    }

    protected function afterFill(): void
    {
        $this->dateAtOpen = $this->data['published_at'] ?? null;
    }

    protected function beforeValidate(): void
    {
        $this->wasOut = $this->isOut();

        if ($this->wasOut || ($this->data['status'] ?? null) !== 'published') {
            return;
        }

        if ($this->isAhead()) {
            $this->data['status'] = 'scheduled';

            return;
        }

        $date = $this->chosenDate();

        if ($date === null || ($this->dateAtOpen !== null && $date->isSameMinute(Carbon::parse($this->dateAtOpen)))) {
            $this->data['published_at'] = now()->toDateTimeString();
        }
    }

    /** @return array<Action> */
    protected function getFormActions(): array
    {
        $save = $this instanceof CreateRecord ? $this->getCreateFormAction() : $this->getSaveFormAction();

        return [
            // Last in the list is first on the screen: the row runs from the right.
            Action::make('publish')
                ->label(fn (): string => $this->isAhead() ? 'Schedule for '.$this->chosenDate()->format('j M, H:i') : 'Publish now')
                ->visible(fn (): bool => $this->isHeldBack())
                ->action(function (): void {
                    $before = $this->data['status'] ?? null;
                    $this->data['status'] = 'published';

                    try {
                        $this instanceof CreateRecord ? $this->create() : $this->save();
                    } catch (ValidationException $exception) {
                        // Something is missing, so it is still a draft and the button stays.
                        $this->data['status'] = $before;

                        throw $exception;
                    }
                }),
            $save
                ->label(fn (): string => $this->saveLabel())
                ->color(fn (): string => $this->isHeldBack() ? 'gray' : 'primary'),
            Action::make('preview')
                ->label('Preview')
                ->color('gray')
                ->extraAttributes(['class' => 'tp-preview-key'])
                ->alpineClickHandler('window.tpPreview($wire)'),
            Action::make('seo')
                ->label(fn (): HtmlString => $this->seoLabel())
                ->color('gray')
                ->link()
                ->extraAttributes(['class' => 'tp-seo-jump'])
                ->alpineClickHandler("document.getElementById('seo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })"),
            // Written by the watcher in keep-draft-script.blade.php.
            Action::make('kept')
                ->label(new HtmlString('<span wire:ignore class="tp-kept" role="status" x-data x-text="$store.kept.says" x-bind:class="{ \'is-failed\': $store.kept.failed }"></span>'))
                ->color('gray')
                ->link()
                ->disabled()
                ->extraAttributes(['class' => 'tp-kept-key']),
        ];
    }

    /** The score, in reach while the text above it is being written. */
    private function seoLabel(): HtmlString
    {
        $get = fn (string $field): mixed => $this->form
            ->getComponentByStatePath("data.{$field}", withHidden: true, withAbsoluteStatePath: true)
            ?->getState() ?? data_get($this->data, $field);

        $result = SeoCheck::run($this->seoState($get));

        return new HtmlString('SEO'.($result['started'] ? ' <span class="tp-tone-'.SeoFields::tone($result['score']).'">'.$result['score'].'</span>' : ''));
    }

    /** @return array<string, mixed> */
    protected function seoState(callable $get): array
    {
        $kind = collect(Desk::all())->firstWhere('resource', static::getResource())['path'] ?? 'news';

        return SeoFields::state($get, $this instanceof CreateRecord ? null : $this->getRecord(), kind: $kind);
    }

    protected function getCreatedNotification(): ?Notification
    {
        return $this->outcome();
    }

    protected function getSavedNotification(): ?Notification
    {
        return $this->outcome();
    }

    /** What happened, and the way to look at it. */
    private function outcome(): Notification
    {
        $piece = $this->getRecord();
        $page = Desk::siteUrl($piece);

        return Notification::make()
            ->success()
            ->title(match (true) {
                $piece->status === 'published' => $this->wasOut ? 'Changes are on the site' : 'Published',
                $piece->status === 'scheduled' => 'Scheduled for '.$piece->published_at?->format('j M Y, H:i'),
                $piece->status === 'ready_for_review' => 'Waiting for review',
                default => 'Draft saved',
            })
            ->actions($page === null ? [] : [
                Action::make('see')->label('View on site')->url($page, shouldOpenInNewTab: true),
            ]);
    }

    private function saveLabel(): string
    {
        $state = $this->data['status'] ?? 'draft';

        return match (true) {
            $state === 'published' && ! $this->isOut() => $this->isAhead() ? 'Schedule' : 'Publish now',
            ! $this instanceof CreateRecord => 'Save changes',
            $state === 'ready_for_review' => 'Send for review',
            $state === 'scheduled' => 'Schedule',
            default => 'Save draft',
        };
    }

    /** Written, but not on its way out. */
    private function isHeldBack(): bool
    {
        return ! $this->isOut() && ! in_array($this->data['status'] ?? null, ['published', 'scheduled'], true);
    }

    private function isOut(): bool
    {
        return ! $this instanceof CreateRecord && $this->getRecord()?->getOriginal('status') === 'published';
    }

    private function isAhead(): bool
    {
        return $this->canSchedule() && ($this->chosenDate()?->isFuture() ?? false);
    }

    private function chosenDate(): ?Carbon
    {
        $date = $this->data['published_at'] ?? null;

        return filled($date) ? Carbon::parse($date) : null;
    }

    /** Guides have no scheduler behind them. */
    protected function canSchedule(): bool
    {
        return true;
    }
}
