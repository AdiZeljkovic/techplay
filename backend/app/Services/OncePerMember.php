<?php

namespace App\Services;

use App\Models\RewardMark;
use App\Models\User;

/**
 * Remembers what a member has already been rewarded for.
 *
 * Finishing a game, publishing a review and publishing an article each pay
 * once, ever. The row they come from cannot hold that: a status moves
 * backwards, a review goes back to draft, an entry is deleted and added again.
 *
 * The bounty ledger used to do this on the side, by its reference column. When
 * bounty was removed the references moved here, so nobody can be paid again
 * for what they had already done.
 */
class OncePerMember
{
    /** True the first time only. The unique index settles two at once. */
    public function claim(User $user, string $reference): bool
    {
        return RewardMark::query()->insertOrIgnore([
            'user_id' => $user->id,
            'reference' => $reference,
            'created_at' => now(),
            'updated_at' => now(),
        ]) === 1;
    }
}
