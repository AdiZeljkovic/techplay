<?php

namespace App\Observers;

use App\Filament\Components\Desk;
use App\Filament\Resources\CommentResource;
use App\Filament\Resources\ReportResource;
use App\Models\Article;
use App\Models\Comment;
use App\Models\Guide;
use App\Models\Report;
use App\Notifications\AdminAlert;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * What the panel's bell says: a piece waiting for review, a scheduled piece
 * that went out, a comment, a report. Four things somebody has to look at, and
 * nothing else; a bell that rings for everything is a bell nobody opens.
 *
 * Whoever did the thing is never told about it. A bell that fails must not take
 * the save with it, so each of these is its own attempt.
 */
class BellObserver
{
    public function saved(Model $model): void
    {
        if (! $model instanceof Article && ! $model instanceof Guide) {
            return;
        }

        // Still dirty while `saved` runs, for a new piece as for a changed one.
        // `wasRecentlyCreated` would not do: it stays true on the same object,
        // so a second save of a new piece would ring again.
        if (! $model->isDirty('status')) {
            return;
        }

        rescue(fn () => match (true) {
            $model->status === 'ready_for_review' => $this->waiting($model),
            $model->status === 'published' && $model->getOriginal('status') === 'scheduled' && auth()->guest() => $this->wentOut($model),
            default => null,
        });
    }

    public function created(Model $model): void
    {
        rescue(fn () => match (true) {
            $model instanceof Comment => $this->commented($model),
            $model instanceof Report => $this->reported($model),
            default => null,
        });
    }

    private function waiting(Article|Guide $piece): void
    {
        $desk = Desk::of($piece);

        if ($desk === null) {
            return;
        }

        AdminAlert::tell(
            AdminAlert::who('publish articles', except: auth()->id()),
            title: $desk['name'].' waiting for review',
            body: e($piece->title),
            icon: 'heroicon-o-clock',
            url: $desk['resource']::getUrl('edit', ['record' => $piece], isAbsolute: false, panel: 'admin'),
            urlLabel: 'Open it',
        );
    }

    /** Nobody is at the screen when the scheduler publishes, so this is how the author hears of it. */
    private function wentOut(Article|Guide $piece): void
    {
        AdminAlert::tell(
            AdminAlert::who(null, also: $piece->author_id),
            title: (Desk::of($piece)['name'] ?? 'A piece').' went out as scheduled',
            body: e($piece->title),
            icon: 'heroicon-o-check-circle',
            url: Desk::siteUrl($piece),
            urlLabel: 'View on site',
        );
    }

    private function commented(Comment $comment): void
    {
        if ($comment->status === 'spam') {
            return;
        }

        $name = $comment->user?->display_name ?: $comment->user?->username ?: 'Somebody';

        AdminAlert::tell(
            AdminAlert::who('moderate comments', except: $comment->user_id),
            title: e($name).($comment->status === 'pending' ? ' commented, and it waits for you' : ' commented'),
            // Stored escaped; undone first, or an apostrophe shows as code.
            body: e(Str::limit(html_entity_decode((string) $comment->content, ENT_QUOTES | ENT_HTML5), 140)),
            icon: 'heroicon-o-chat-bubble-left',
            url: CommentResource::getUrl('edit', ['record' => $comment], isAbsolute: false, panel: 'admin'),
            urlLabel: 'Open it',
        );
    }

    private function reported(Report $report): void
    {
        AdminAlert::tell(
            AdminAlert::who('moderate comments', except: $report->user_id),
            title: 'A comment was reported',
            body: filled($report->reason) ? e(Str::limit(html_entity_decode($report->reason, ENT_QUOTES | ENT_HTML5), 140)) : 'No reason given.',
            icon: 'heroicon-o-flag',
            url: ReportResource::getUrl('edit', ['record' => $report], isAbsolute: false, panel: 'admin'),
            urlLabel: 'Open it',
        );
    }
}
