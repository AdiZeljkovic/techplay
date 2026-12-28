<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Friendship;
use App\Models\Game;
use App\Notifications\RankUpNotification;
use App\Services\ChatService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;

class NotificationController extends Controller
{
    use ApiResponse;

    /**
     * GET /notifications — recent in-app notifications (paginated).
     */
    public function index(Request $request): JsonResponse
    {
        $userId = Auth::id();

        $items = DatabaseNotification::where('notifiable_type', 'App\\Models\\User')
            ->where('notifiable_id', $userId)
            ->orderByDesc('created_at')
            ->paginate(20);

        // A row about a game shows its cover. Most of those notifications store
        // only the slug, so the covers of one page are read in one query.
        $slugs = $items->getCollection()->map(fn ($n) => $n->data['game_slug'] ?? null)->filter()->unique();
        $covers = $slugs->isEmpty() ? collect() : Game::whereIn('slug', $slugs)->pluck('cover_url', 'slug');

        $items->getCollection()->transform(fn ($n) => $this->present($n, $covers));

        return $this->paginated($items);
    }

    /**
     * PATCH /notifications/{id}/read — mark a single notification read.
     */
    public function markRead(Request $request, string $id): JsonResponse
    {
        DatabaseNotification::where('notifiable_id', Auth::id())
            ->where('id', $id)
            ->update(['read_at' => now()]);

        return $this->success(['message' => 'Marked as read']);
    }

    /**
     * POST /notifications/read-all — mark all as read.
     */
    public function markAllRead(Request $request): JsonResponse
    {
        DatabaseNotification::where('notifiable_type', 'App\\Models\\User')
            ->where('notifiable_id', Auth::id())
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return $this->success(['message' => 'All notifications marked as read']);
    }

    /**
     * GET /user/notifications/counts — aggregated badge counts for the header.
     */
    public function counts(Request $request): JsonResponse
    {
        $userId = Auth::id();

        // The envelope in the header used to count messages.is_read = false
        // for rows addressed to this user. Nothing has written is_read since
        // the Social Hub replaced the old inbox — unread is derived from
        // conversation_participants.last_read_at now — and group messages carry
        // no receiver_id at all. So the badge counted every direct message ever
        // received, never cleared when the conversation was read, and missed
        // groups entirely: the header said 1 while the hub said 0 unread.
        $unreadMessages = app(ChatService::class)->unreadCount($request->user());

        $pendingRequests = Friendship::where('receiver_id', $userId)
            ->where('status', 'pending')
            ->count();

        $unreadNotifications = DatabaseNotification::where('notifiable_type', 'App\\Models\\User')
            ->where('notifiable_id', $userId)
            ->whereNull('read_at')
            ->count();

        // The rank-up screen opens by itself on the first visit after the rank
        // was reached. Only a recent one: a member who has ignored the bell for
        // a year should not be congratulated on something from last winter.
        $rankUp = $unreadNotifications === 0 ? null : DatabaseNotification::where('notifiable_type', 'App\\Models\\User')
            ->where('notifiable_id', $userId)
            ->where('type', RankUpNotification::class)
            ->whereNull('read_at')
            ->where('created_at', '>', now()->subWeek())
            ->latest()
            ->first();

        return response()->json([
            'unread_messages' => $unreadMessages,
            'pending_requests' => $pendingRequests,
            'unread_notifications' => $unreadNotifications,
            'total' => $unreadMessages + $pendingRequests + $unreadNotifications,
            'rank_up' => $rankUp ? ['id' => $rankUp->id, 'rank' => $rankUp->data['rank'] ?? null] : null,
        ]);
    }

    /** @param  Collection<string, string|null>  $covers  game slug => cover */
    private function present(DatabaseNotification $n, Collection $covers): array
    {
        $data = $n->data;

        // The three forum notifications store who and where but no sentence, so
        // the bell used to show them as an empty row with only a time on it.
        $forum = match ($data['type'] ?? null) {
            'forum_reply' => ($data['replier_name'] ?? 'Someone').' replied to your thread',
            'thread_watch' => ($data['replier_name'] ?? 'Someone').' replied in a thread you watch',
            'forum_mention' => ($data['mentioner_name'] ?? 'Someone').' mentioned you',
            default => null,
        };

        return [
            'id' => $n->id,
            'type' => $data['type'] ?? 'general',
            'title' => $data['title'] ?? $forum,
            'message' => $data['message'] ?? $data['thread_title'] ?? $data['body'] ?? null,
            'link' => $data['link'] ?? null,
            'icon_path' => $data['icon_path'] ?? $covers[$data['game_slug'] ?? ''] ?? null,
            // Who it is about, for the rows that are about a person.
            'sender_username' => $data['sender_username'] ?? null,
            'sender_avatar_url' => $data['sender_avatar_url'] ?? null,
            // Which rank was reached, for rank_up.
            'rank' => $data['rank'] ?? null,
            'is_read' => ! is_null($n->read_at),
            'created_at' => $n->created_at?->toISOString(),
        ];
    }
}
