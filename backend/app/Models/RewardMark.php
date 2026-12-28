<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One thing a member has already been rewarded for. See OncePerMember. */
class RewardMark extends Model
{
    protected $fillable = ['user_id', 'reference'];
}
