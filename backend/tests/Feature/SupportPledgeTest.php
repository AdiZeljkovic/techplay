<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\SupportTier;
use App\Models\User;
use App\Models\UserSupport;
use App\Services\PayPalService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery\MockInterface;
use Tests\TestCase;

/** What the browser says about a payment is checked with PayPal, all of it. */
class SupportPledgeTest extends TestCase
{
    use RefreshDatabase;

    private const ORDER = '5O190127TN364715T';

    private function tier(string $price, ?string $plan = null): SupportTier
    {
        return SupportTier::create(['name' => 'Tier '.$price, 'price' => $price, 'paypal_plan_id' => $plan, 'is_active' => true]);
    }

    private function paypalSays(array $order = [], array $subscription = []): void
    {
        $this->mock(PayPalService::class, function (MockInterface $mock) use ($order, $subscription) {
            $mock->shouldReceive('getOrder')->andReturn($order);
            $mock->shouldReceive('getSubscription')->andReturn($subscription);
        });
    }

    private function paid(string $value, string $currency = 'EUR'): array
    {
        return ['status' => 'COMPLETED', 'purchase_units' => [['amount' => ['value' => $value, 'currency_code' => $currency]]]];
    }

    private function pledge(array $body)
    {
        return $this->actingAs(User::factory()->create())->postJson('/api/v1/support/pledge', $body);
    }

    public function test_a_payment_of_the_right_amount_buys_the_tier_once(): void
    {
        $tier = $this->tier('4.99');
        $this->paypalSays($this->paid('4.99'));

        $this->pledge(['tier_id' => $tier->id, 'orderID' => self::ORDER])->assertCreated();
        $this->pledge(['tier_id' => $tier->id, 'orderID' => self::ORDER])->assertStatus(409);
    }

    public function test_a_reference_with_anything_added_to_it_is_refused(): void
    {
        $tier = $this->tier('4.99');
        $this->paypalSays($this->paid('4.99'));

        foreach ([self::ORDER.'?x=1', self::ORDER.'/../x', strtolower(self::ORDER), self::ORDER."\n"] as $reference) {
            // The framework trims the last one, which leaves the plain reference.
            if (trim($reference) === self::ORDER) {
                continue;
            }

            $this->pledge(['tier_id' => $tier->id, 'orderID' => $reference])->assertStatus(422);
        }

        $this->assertSame(0, UserSupport::count());
    }

    public function test_the_currency_counts(): void
    {
        $tier = $this->tier('4.99');
        $this->paypalSays($this->paid('4.99', 'HUF'));

        $this->pledge(['tier_id' => $tier->id, 'orderID' => self::ORDER])->assertStatus(422);
    }

    public function test_a_shop_order_is_not_a_pledge_too(): void
    {
        $tier = $this->tier('4.99');
        $this->paypalSays($this->paid('4.99'));
        Order::create(['user_id' => User::factory()->create()->id, 'status' => 'completed', 'total_price' => 9.76, 'payment_method' => 'paypal', 'shipping_address' => 'Neka ulica 1', 'paypal_order_id' => self::ORDER]);

        $this->pledge(['tier_id' => $tier->id, 'orderID' => self::ORDER])->assertStatus(409);
    }

    public function test_a_subscription_buys_the_tier_its_plan_belongs_to(): void
    {
        $this->tier('4.99', 'P-CHEAP');
        $dear = $this->tier('19.99', 'P-DEAR');

        $this->paypalSays(subscription: ['status' => 'ACTIVE', 'plan_id' => 'P-CHEAP']);
        $this->pledge(['tier_id' => $dear->id, 'subscriptionID' => 'I-BW452GLLEP1G'])->assertStatus(422);

        $this->paypalSays(subscription: ['status' => 'APPROVED', 'plan_id' => 'P-DEAR']);
        $this->pledge(['tier_id' => $dear->id, 'subscriptionID' => 'I-BW452GLLEP1G'])->assertStatus(422);

        $this->paypalSays(subscription: ['status' => 'ACTIVE', 'plan_id' => 'P-DEAR']);
        $this->pledge(['tier_id' => $dear->id, 'subscriptionID' => 'I-BW452GLLEP1G'])->assertCreated();
    }
}
