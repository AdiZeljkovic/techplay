<?php

namespace App\Exceptions;

use RuntimeException;

/** A giveaway has its winners, and a second click must not draw again. */
class AlreadyDrawn extends RuntimeException {}
