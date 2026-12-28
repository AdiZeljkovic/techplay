<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GameRating extends Model
{
    protected $fillable = ['user_id', 'game_id', 'game_slug', 'rating', 'review', 'is_draft'];

    protected $casts = [
        'rating' => 'integer',
        'is_draft' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function game(): BelongsTo
    {
        return $this->belongsTo(Game::class);
    }

    /** The review's own page on the site. */
    public function path(): string
    {
        return '/profile/'.($this->user?->username ?? '').'/review/'.($this->game?->slug ?? $this->game_slug);
    }
}
