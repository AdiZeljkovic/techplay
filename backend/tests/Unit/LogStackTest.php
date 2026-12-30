<?php

namespace Tests\Unit;

use App\Support\LogStack;
use PHPUnit\Framework\TestCase;

/**
 * The two rules of the `stack` log channel.
 *
 * Both are about an `.env` nobody edited: one that still names a channel that
 * was deleted, and one that never named the tracker at all.
 */
class LogStackTest extends TestCase
{
    public function test_it_is_what_the_environment_names(): void
    {
        $this->assertSame(['daily'], LogStack::channels('daily', false));
        $this->assertSame(['daily', 'slack'], LogStack::channels(' daily , slack ', false));
    }

    public function test_a_stack_that_still_names_telegram_does_not_ask_for_it(): void
    {
        // Production's .env on the day the channel was removed. Asking Laravel
        // for a channel that does not exist throws on every write.
        $this->assertSame(['daily'], LogStack::channels('daily,telegram', false));
    }

    public function test_nothing_left_means_the_single_file_and_not_no_log(): void
    {
        $this->assertSame(['single'], LogStack::channels('telegram', false));
        $this->assertSame(['single'], LogStack::channels('', false));
    }

    public function test_the_tracker_is_added_wherever_it_has_an_address(): void
    {
        $this->assertSame(['daily', 'sentry'], LogStack::channels('daily', true));
        $this->assertSame(['daily', 'sentry'], LogStack::channels('daily,telegram', true));
        $this->assertSame(['single', 'sentry'], LogStack::channels('', true));
    }

    public function test_the_tracker_is_not_added_twice_or_without_an_address(): void
    {
        $this->assertSame(['daily', 'sentry'], LogStack::channels('daily,sentry', true));
        $this->assertSame(['daily'], LogStack::channels('daily', false));
    }
}
