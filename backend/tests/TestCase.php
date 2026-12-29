<?php

namespace Tests;

use Illuminate\Contracts\Validation\UncompromisedVerifier;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Sleep;

abstract class TestCase extends BaseTestCase
{
    /**
     * The suite empties the database it runs on, so it runs on its own or not
     * at all. On 30 Dec 2026 `php artisan test --env=testing` skipped the step
     * that clears .env, reached the dev box's real database and wiped it.
     *
     * Checked here because RefreshDatabase starts as soon as the app exists.
     */
    public function createApplication()
    {
        $app = parent::createApplication();
        $name = $app['config']['database.default'];
        $database = $app['config']["database.connections.{$name}.database"];

        if ($name !== 'sqlite' || $database !== ':memory:') {
            fwrite(STDERR, "\nTests refuse to run on {$name}:{$database}. They empty the database; only sqlite :memory: is allowed.\n");
            exit(1);
        }

        return $app;
    }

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
