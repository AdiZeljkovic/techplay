<?php

namespace App\Policies;

use App\Models\User;

/**
 * Money, personal data, site configuration and the XP economy —
 * orders, products, mail wording, achievements, ranks and site settings.
 *
 * No editorial permission reaches these. isAdmin() in the parent is the only
 * way in.
 */
class AdminOnlyPolicy extends PanelPolicy
{
    protected function grants(User $user): bool
    {
        return false;
    }
}
