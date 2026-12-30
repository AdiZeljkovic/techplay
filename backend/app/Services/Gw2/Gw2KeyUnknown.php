<?php

namespace App\Services\Gw2;

/**
 * ArenaNet says it has no such key: a 400 with "invalid key" in the body.
 *
 * Still a Gw2Unavailable, on purpose. This API is known to answer "invalid
 * key" for a moment about a key that is perfectly good, so a sync that meets
 * this comes back later exactly as it did before, and nothing marks a
 * connection broken because of it.
 *
 * The one place that tells it apart is the connect screen. A player who had
 * pasted a key with a character wrong was told "ArenaNet is not answering
 * right now", and waited for a service that had answered at once (seen on
 * 30 December 2026 with a well-formed key that does not exist).
 */
class Gw2KeyUnknown extends Gw2Unavailable {}
