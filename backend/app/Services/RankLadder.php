<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Everybody on the rung their XP puts them on.
 *
 * `users.rank_id` is worked out when somebody earns something, so moving a
 * threshold or removing a rank left people on the old one, or on one that was
 * gone, until they next earned. One statement and no model events: nobody
 * climbed anything, so nobody is congratulated. Ranks have no screen in the
 * panel: the migration that changes one calls this after it.
 */
class RankLadder
{
    /** @return int how many people moved */
    public function reseat(): int
    {
        $right = '(select id from ranks where min_xp <= coalesce(users.xp, 0) order by min_xp desc, id limit 1)';

        return DB::table('users')
            ->whereRaw("rank_id <> {$right}")
            ->update(['rank_id' => DB::raw($right)]);
    }
}
