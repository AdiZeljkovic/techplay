<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use App\Services\PayPalService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * What a PayPal event may do to a shop order.
 *
 * Checked by running it, because "the code looks right" is not a claim anyone
 * should make about money. Signature verification is stubbed: PayPal's verify
 * endpoint is a network call and is not what these tests are about.
 */
class PayPalWebhookTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['paypal.webhook_id' => 'WH-TEST']);

        Http::fake([
            '*verify-webhook-signature*' => Http::response(['verification_status' => 'SUCCESS'], 200),
            '*oauth2/token*' => Http::response(['access_token' => 'test-token'], 200),
            '*' => Http::response([], 200),
        ]);
    }

    private function hook(array $payload)
    {
        return $this->withHeaders([
            'PAYPAL-TRANSMISSION-ID' => 'tx-1',
            'PAYPAL-TRANSMISSION-TIME' => now()->toIso8601String(),
            'PAYPAL-TRANSMISSION-SIG' => 'sig',
            'PAYPAL-CERT-URL' => 'https://api.paypal.com/cert',
            'PAYPAL-AUTH-ALGO' => 'SHA256withRSA',
        ])->postJson('/api/v1/webhooks/paypal', $payload);
    }

    private function order(string $status = 'pending'): Order
    {
        return Order::create([
            'user_id' => User::factory()->create()->id, 'status' => $status, 'total_price' => 50,
            'payment_method' => 'paypal', 'shipping_address' => 'Somewhere 1',
        ]);
    }

    private function paid(Order $order, array $over = [], string $event = 'WH-EVT-1'): array
    {
        return ['id' => $event, 'event_type' => 'PAYMENT.SALE.COMPLETED', 'resource' => array_replace([
            'id' => 'SALE-1', 'custom_id' => $order->id,
            'amount' => ['total' => app(PayPalService::class)->toPayableAmount(50), 'currency' => config('paypal.currency')],
        ], $over)];
    }

    public function test_a_payment_completes_the_order_it_is_for(): void
    {
        $order = $this->order();

        $this->hook($this->paid($order))->assertOk();

        $this->assertSame('completed', $order->fresh()->status);
        $this->assertSame('SALE-1', $order->fresh()->paypal_transaction_id);
    }

    public function test_the_wrong_amount_or_currency_completes_nothing(): void
    {
        $order = $this->order();

        $this->hook($this->paid($order, ['amount' => ['total' => 0.01, 'currency' => config('paypal.currency')]], 'WH-EVT-a'))->assertOk();
        $this->hook($this->paid($order, ['amount' => ['total' => app(PayPalService::class)->toPayableAmount(50), 'currency' => 'JPY']], 'WH-EVT-b'))->assertOk();

        $this->assertSame('pending', $order->fresh()->status);
    }

    public function test_a_cancelled_order_does_not_come_back(): void
    {
        $order = $this->order('cancelled');

        $this->hook($this->paid($order))->assertOk();

        $this->assertSame('cancelled', $order->fresh()->status);
    }

    /** PayPal redelivers until it gets a 2xx, so the same event twice is the normal path. */
    public function test_the_same_event_is_handled_once(): void
    {
        $payload = $this->paid($this->order());

        $this->assertSame('success', $this->hook($payload)->assertOk()->json('status'));
        $this->assertSame('duplicate', $this->hook($payload)->assertOk()->json('status'));
    }

    /** A claimed event that then fails must be claimable again. */
    public function test_a_failed_event_can_be_redelivered(): void
    {
        $order = $this->order();
        $fail = true;
        Order::updating(function () use (&$fail) {
            throw_if($fail, new \RuntimeException('the database went away'));
        });

        $this->hook($this->paid($order))->assertStatus(500);
        $this->assertSame('pending', $order->fresh()->status);

        $fail = false;
        $this->hook($this->paid($order))->assertOk();
        $this->assertSame('completed', $order->fresh()->status);
    }

    public function test_a_refund_marks_the_order_refunded(): void
    {
        $order = $this->order('completed');
        $order->update(['paypal_transaction_id' => 'SALE-1']);

        $this->hook(['id' => 'WH-EVT-r', 'event_type' => 'PAYMENT.SALE.REFUNDED', 'resource' => ['id' => 'REF-1', 'sale_id' => 'SALE-1']])->assertOk();

        $this->assertSame('refunded', $order->fresh()->status);
    }
}
