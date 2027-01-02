<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * Text kept from the writing screen before it was saved. See KeepsTheDraft.
 */
class PieceDraft extends Model
{
    /** Older than this it is an idea somebody gave up (prune:derived-history). */
    public const DAYS = 30;

    protected $fillable = ['token', 'user_id', 'kind', 'piece_id', 'title', 'state'];

    protected $casts = [
        'state' => 'array',
    ];

    /** One person's own unsaved text for one screen. Nobody is offered anybody else's. */
    public function scopeFor(Builder $query, int $user, string $kind, ?int $piece): Builder
    {
        return $query->where('user_id', $user)->where('kind', $kind)->where('piece_id', $piece);
    }

    /**
     * The piece was saved, so nothing is unsaved.
     *
     * The mark is for the copy that was already on its way from the browser
     * when Save was pressed: arriving a moment later, it would bring the row
     * back and the screen would offer text that is in the article.
     */
    public static function close(string $token): void
    {
        static::query()->where('token', $token)->delete();
        Cache::put("piece-draft-closed:{$token}", true, now()->addMinutes(10));
    }

    public static function isClosed(string $token): bool
    {
        return Cache::has("piece-draft-closed:{$token}");
    }
}
