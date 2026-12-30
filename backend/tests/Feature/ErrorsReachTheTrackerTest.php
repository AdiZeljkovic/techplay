<?php

namespace Tests\Feature;

use App\Support\LogStack;
use Illuminate\Support\Facades\Log;
use Monolog\Handler\StreamHandler;
use RuntimeException;
use Sentry\ClientBuilder;
use Sentry\Event;
use Sentry\State\Hub;
use Sentry\State\HubInterface;
use Sentry\Transport\Result;
use Sentry\Transport\ResultStatus;
use Sentry\Transport\TransportInterface;
use Tests\TestCase;

/**
 * An error the backend logs reaches the error tracker.
 *
 * For months it did not. The SDK was installed and had its DSN, a comment in
 * LoggingService said errors arrived, and on 30 Dec 2026 GlitchTip's Backend
 * project held no event at all: nothing handed the SDK anything. It went
 * unnoticed because Telegram was the channel people believed in, and that one
 * had been refusing its token.
 *
 * So this does not test the SDK. It tests that our own stack writes to it:
 * what leaves, at which level, and that an exception leaves once.
 */
class ErrorsReachTheTrackerTest extends TestCase
{
    /** @var list<Event> */
    private array $sent = [];

    protected function setUp(): void
    {
        parent::setUp();

        $sent = &$this->sent;

        $transport = new class($sent) implements TransportInterface
        {
            /** @param list<Event> $sent */
            public function __construct(private array &$sent) {}

            public function send(Event $event): Result
            {
                $this->sent[] = $event;

                return new Result(ResultStatus::success(), $event);
            }

            public function close(?int $timeout = null): Result
            {
                return new Result(ResultStatus::success());
            }
        };

        // No default integrations: they install process-wide error handlers,
        // and this process belongs to PHPUnit.
        $client = ClientBuilder::create(['dsn' => 'http://public@127.0.0.1/1', 'default_integrations' => false])
            ->setTransport($transport)
            ->getClient();

        $this->app->instance(HubInterface::class, new Hub($client));

        // The stack as production builds it, with the file swapped for a
        // stream that keeps nothing, so the test writes nowhere but into the
        // transport above. Not the `null` channel: Monolog's NullHandler
        // reports every record as handled, and the handlers after it in the
        // stack never see it. Production logs to `stack`; a developer's .env
        // may say otherwise.
        config([
            'logging.default' => 'stack',
            'logging.channels.quiet' => [
                'driver' => 'monolog',
                'handler' => StreamHandler::class,
                'with' => ['stream' => 'php://memory'],
            ],
            'logging.channels.stack.channels' => LogStack::channels('quiet,telegram', true),
        ]);
        Log::forgetChannel('stack');
        Log::forgetChannel('sentry');
    }

    public function test_the_stack_production_builds_includes_the_tracker(): void
    {
        $this->assertSame(['quiet', 'sentry'], config('logging.channels.stack.channels'));
        $this->assertSame('error', config('logging.channels.sentry.level'));
    }

    public function test_an_error_line_arrives_as_a_message(): void
    {
        Log::channel('stack')->error('Scheduled task failed: games:enrich-steam');

        $this->assertCount(1, $this->sent);
        $this->assertSame('Scheduled task failed: games:enrich-steam', $this->sent[0]->getMessage());
        $this->assertSame('error', (string) $this->sent[0]->getLevel());
    }

    public function test_anything_below_an_error_stays_home(): void
    {
        Log::channel('stack')->warning('[SLOW QUERY] Query took 900ms');
        Log::channel('stack')->info('a worker started');

        $this->assertSame([], $this->sent);
    }

    public function test_a_caught_exception_arrives_with_its_stack(): void
    {
        // How CommentController and ShopController report what they caught.
        Log::channel('stack')->error('Order failed', ['user' => 7, 'exception' => new RuntimeException('PayPal said no')]);

        $this->assertCount(1, $this->sent);
        $exceptions = $this->sent[0]->getExceptions();
        $this->assertCount(1, $exceptions);
        $this->assertSame(RuntimeException::class, $exceptions[0]->getType());
        $this->assertSame('PayPal said no', $exceptions[0]->getValue());
    }

    public function test_an_uncaught_exception_arrives_once(): void
    {
        // Laravel's handler logs what it reports. If bootstrap/app.php also
        // called Integration::handles(), this would be two.
        report(new RuntimeException('nobody caught this'));

        $this->assertCount(1, $this->sent);
        $this->assertSame('nobody caught this', $this->sent[0]->getExceptions()[0]->getValue());
    }
}
