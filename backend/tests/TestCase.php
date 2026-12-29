<?php

namespace Tests;

use Illuminate\Contracts\Validation\UncompromisedVerifier;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Sleep;

abstract class TestCase extends BaseTestCase
{
    /**
     * Nothing in a test run may actually sleep.
     *
     * Five platform integrations now build their HTTP clients with
     * `retry(2, 1500)` — the right behaviour against a store that drops a
     * request, and a real three-second pause every time a test fakes a
     * failure. Measured on the two newest suites: 35.5s before, 11.8s after.
     *
     * `Sleep::fake()` records the pauses instead of taking them, so retry
     * logic still runs and still counts its attempts — a test asserting that a
     * call was retried keeps working. Production is untouched.
     */
    protected function setUp(): void
    {
        parent::setUp();

        Sleep::fake();
        $this->passwordsAreLeaked(false);
    }

    /**
     * Registration asks haveibeenpwned.com whether a password has leaked. Asked
     * for real, the suite needs a network, and five tests kept failing once
     * their made-up passwords had turned up in an actual leak.
     */
    protected function passwordsAreLeaked(bool $leaked): void
    {
        // Validation is a deferred provider: loaded later, it would put the real one back.
        $this->app->make('validator');
        $this->app->instance(UncompromisedVerifier::class, new class($leaked) implements UncompromisedVerifier
        {
            public function __construct(private bool $leaked) {}

            public function verify($data): bool
            {
                return ! $this->leaked;
            }
        });
    }
}
