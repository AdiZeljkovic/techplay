<?php

namespace App\Observers;

use App\Events\CommentPosted;
use App\Events\NotificationReceived;
use App\Models\Comment;
use App\Models\GameRating;
use App\Models\User;
use App\Services\QuestService;
use App\Services\SanitizationService;
use App\Services\XpService;

class CommentObserver
{
    /**
     * Clean the body before it is stored, whoever is storing it.
     *
     * This lived only in CommentController, so a moderator editing the same
     * comment in the admin panel wrote straight past it. Here it covers both
     * doors, and sanitising already-clean text is a no-op — the controller can
     * keep its own call, which it needs anyway to run spam detection before
     * deciding whether to save at all.
     */
    public function saving(Comment $comment): void
    {
        if ($comment->isDirty('content') && is_string($comment->content)) {
            $comment->content = app(SanitizationService::class)->sanitizePlainText($comment->content);
        }
    }

    /**
     * Handle the Comment "created" event.
     */
    public function created(Comment $comment): void
    {
        // Only broadcast approved comments
        if ($comment->status === 'approved') {
            broadcast(new CommentPosted($comment))->toOthers();

            // Notify the content owner (if not self-commenting)
            $this->notifyContentOwner($comment);
        }
    }

    /**
     * Handle the Comment "updated" event.
     */
    public function updated(Comment $comment): void
    {
        // If comment was just approved, broadcast it
        if ($comment->isDirty('status') && $comment->status === 'approved') {
            broadcast(new CommentPosted($comment))->toOthers();

            // Approval is when the comment starts existing for other people,
            // so it is also when it earns. Paid once ever: a moderator moving
            // a comment between pending and approved must not pay each time.
            if ($comment->xp_awarded_at === null && strlen((string) $comment->content) >= 10) {
                try {
                    $author = $comment->user;

                    if ($author) {
                        app(XpService::class)->awardXp($author, XpService::XP_COMMENT, 'comment');
                        app(QuestService::class)->progress($author, 'comment_posted');
                        $comment->forceFill(['xp_awarded_at' => now()])->saveQuietly();
                    }
                } catch (\Throwable) {
                }
            }
        }
    }

    /**
     * Notify the original content owner about the new comment.
     */
    private function notifyContentOwner(Comment $comment): void
    {
        $commentable = $comment->commentable;

        if (! $commentable) {
            return;
        }

        // Get content owner (author_id for articles, user_id for other content)
        $ownerId = $commentable->author_id ?? $commentable->user_id ?? null;

        if (! $ownerId || $ownerId === $comment->user_id) {
            return;
        } // Don't notify self

        $owner = User::find($ownerId);
        if (! $owner) {
            return;
        }

        $contentType = class_basename($comment->commentable_type);
        $contentTitle = $commentable instanceof GameRating ? 'your review' : ($commentable->title ?? $commentable->name ?? 'your content');

        broadcast(new NotificationReceived(
            $owner,
            'comment',
            "{$comment->user->name} commented on {$contentTitle}",
            $this->getContentUrl($comment),
            ['comment_id' => $comment->id]
        ));
    }

    /**
     * Where the reader is sent when they tap the notification.
     *
     * This pluralised the model name — Article became `/articles/`, a path the
     * site does not serve. Articles live under the section they belong to, and
     * a comment on one sent its author to a 404. Games and guides happened to
     * come out right by coincidence of naming, which is why it went unnoticed.
     */
    private function getContentUrl(Comment $comment): string
    {
        $commentable = $comment->commentable;

        // A review has no slug: it is found by its writer and its game.
        if ($commentable instanceof GameRating) {
            return $commentable->path()."#comment-{$comment->id}";
        }

        $slug = $commentable->slug ?? $comment->commentable_id;

        $section = match (strtolower(class_basename($comment->commentable_type))) {
            'article' => match ($commentable?->category?->type) {
                'reviews', 'review' => 'reviews',
                'tech', 'hardware' => 'hardware',
                'guides', 'guide' => 'guides',
                default => 'news',
            },
            'guide' => 'guides',
            'game' => 'games',
            default => strtolower(class_basename($comment->commentable_type)).'s',
        };

        return "/{$section}/{$slug}#comment-{$comment->id}";
    }
}
