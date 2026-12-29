<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\AchievementService;
use App\Services\PayPalService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * PayPal Webhook Handler with Signature Verification
 *
 * SECURITY: Verifies webhook authenticity using PayPal's signature mechanism
 * Prevents fraudulent payment confirmations
 *
 * Setup Required:
 * 1. Add to .env:
 *    PAYPAL_WEBHOOK_ID=your_webhook_id_from_paypal_dashboard
 * 2. Configure webhook URL in PayPal Dashboard:
 *    https://your-domain.com/api/v1/webhooks/paypal
 * 3. Subscribe to events: PAYMENT.SALE.COMPLETED and PAYMENT.SALE.REFUNDED
 */
class PayPalWebhookController extends Controller
{
    /**
     * Handle incoming PayPal webhook
     *
     * IMPORTANT: This endpoint must be EXEMPT from CSRF verification
     * Add to VerifyCsrfToken middleware exceptions: 'api/v1/webhooks/paypal'
     */
    public function handleWebhook(Request $request)
    {
        // 1. Verify webhook signature
        if (! $this->verifyWebhookSignature($request)) {
            Log::warning('PayPal webhook signature verification failed', [
                'ip' => $request->ip(),
                'headers' => $request->headers->all(),
            ]);

            return response()->json(['error' => 'Invalid signature'], 401);
        }

        // 2. Parse webhook data
        $eventType = $request->input('event_type');
        $resource = $request->input('resource');

        // 2a. Once only.
        //
        // PayPal redelivers an event until it gets a 2xx, and this handler
        // answers 500 on any exception — so retries are the normal path, not an
        // edge case. `Cache::add` is atomic, so two workers racing
        // the same redelivery cannot both win it. A day covers PayPal's retry
        // window several times over.
        $eventId = $request->input('id');

        if ($eventId && ! Cache::add("paypal:event:{$eventId}", true, now()->addDay())) {
            Log::info('PayPal webhook already handled, skipping', [
                'event_id' => $eventId,
                'event_type' => $eventType,
            ]);

            return response()->json(['status' => 'duplicate'], 200);
        }

        Log::info('PayPal webhook received', [
            'event_type' => $eventType,
            'resource_id' => $resource['id'] ?? null,
        ]);

        // 3. Handle different event types
        try {
            match ($eventType) {
                'PAYMENT.SALE.COMPLETED' => $this->handlePaymentCompleted($resource),
                'PAYMENT.SALE.REFUNDED' => $this->handlePaymentRefunded($resource),
                default => Log::info('Unhandled PayPal webhook event', ['type' => $eventType]),
            };

            return response()->json(['status' => 'success'], 200);

        } catch (\Exception $e) {
            // Hand the claim back. A 500 asks PayPal to redeliver, and a
            // redelivery that finds the event already marked handled would be
            // dropped — the failure would be permanent and silent.
            if ($eventId) {
                Cache::forget("paypal:event:{$eventId}");
            }

            Log::error('PayPal webhook processing error', [
                'event_type' => $eventType,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json(['error' => 'Processing failed'], 500);
        }
    }

    /**
     * Verify PayPal webhook signature
     *
     * SECURITY: Validates that webhook actually came from PayPal
     * Uses PAYPAL-TRANSMISSION-* headers to verify authenticity
     */
    private function verifyWebhookSignature(Request $request): bool
    {
        $webhookId = config('paypal.webhook_id');

        // If webhook ID not configured, skip verification in dev (UNSAFE in production!)
        if (empty($webhookId)) {
            Log::warning('PayPal webhook ID not configured - signature verification skipped');

            return config('app.env') === 'local'; // Only allow in local dev
        }

        // Get PayPal headers
        $transmissionId = $request->header('PAYPAL-TRANSMISSION-ID');
        $transmissionTime = $request->header('PAYPAL-TRANSMISSION-TIME');
        $transmissionSig = $request->header('PAYPAL-TRANSMISSION-SIG');
        $certUrl = $request->header('PAYPAL-CERT-URL');
        $authAlgo = $request->header('PAYPAL-AUTH-ALGO');

        if (! $transmissionId || ! $transmissionTime || ! $transmissionSig) {
            return false;
        }

        // Get raw body
        $body = $request->getContent();

        // Verified against PayPal's own API, below. The note that used to stand
        // here called this a TODO awaiting the PayPal SDK, directly above the
        // call that does the work — so anyone reading it would conclude webhooks
        // were unverified when they are not. The SDK is not needed for this: one
        // documented REST endpoint answers it.
        //
        // POST /v1/notifications/verify-webhook-signature
        // Request body:
        // {
        //   "auth_algo": $authAlgo,
        //   "cert_url": $certUrl,
        //   "transmission_id": $transmissionId,
        //   "transmission_sig": $transmissionSig,
        //   "transmission_time": $transmissionTime,
        //   "webhook_id": $webhookId,
        //   "webhook_event": $body (parsed as JSON)
        // }
        //
        // Response: { "verification_status": "SUCCESS" | "FAILURE" }

        $verificationResult = $this->callPayPalVerificationAPI([
            'auth_algo' => $authAlgo,
            'cert_url' => $certUrl,
            'transmission_id' => $transmissionId,
            'transmission_sig' => $transmissionSig,
            'transmission_time' => $transmissionTime,
            'webhook_id' => $webhookId,
            'webhook_event' => json_decode($body, true),
        ]);

        return $verificationResult === 'SUCCESS';
    }

    /**
     * Call PayPal webhook verification API
     *
     * SECURITY: Server-side verification prevents replay attacks
     */
    private function callPayPalVerificationAPI(array $data): string
    {
        try {
            // Get PayPal access token
            $accessToken = app(PayPalService::class)->getAccessToken();

            $baseUrl = config('paypal.mode') === 'live'
                ? 'https://api.paypal.com'
                : 'https://api.sandbox.paypal.com';

            $response = Http::withToken($accessToken)
                ->post($baseUrl.'/v1/notifications/verify-webhook-signature', $data);

            if ($response->successful()) {
                $result = $response->json();

                return $result['verification_status'] ?? 'FAILURE';
            }

            Log::error('PayPal webhook verification API failed', [
                'status' => $response->status(),
                'body' => $response->body(),
            ]);

            return 'FAILURE';

        } catch (\Exception $e) {
            Log::error('PayPal webhook verification exception', [
                'error' => $e->getMessage(),
            ]);

            return 'FAILURE';
        }
    }

    // ═══════════════════════════════════════════════════════════════
    // EVENT HANDLERS
    // ═══════════════════════════════════════════════════════════════

    private function handlePaymentCompleted(array $resource): void
    {
        $orderId = $resource['custom_id'] ?? null; // Your internal order ID
        $paypalTransactionId = $resource['id'] ?? null;

        if (! $orderId) {
            Log::warning('Payment completed but no custom_id found', ['resource' => $resource]);

            return;
        }

        $order = Order::find($orderId);
        if (! $order) {
            Log::error('Order not found for completed payment', ['order_id' => $orderId]);

            return;
        }

        // A signed event says PayPal took some money, not that it was the money
        // for this order. A refunded or cancelled order does not come back
        // either: only one that is still waiting can be completed.
        if ($order->status !== 'pending') {
            Log::info('Payment event for an order that is not waiting', ['order_id' => $orderId, 'status' => $order->status]);

            return;
        }

        $paid = (float) ($resource['amount']['value'] ?? $resource['amount']['total'] ?? 0);
        $currency = $resource['amount']['currency_code'] ?? $resource['amount']['currency'] ?? null;
        $due = app(PayPalService::class)->toPayableAmount((float) $order->total_price);

        if ($currency !== config('paypal.currency') || abs($paid - $due) > 0.01) {
            Log::error('Payment does not match its order', [
                'order_id' => $orderId, 'due' => $due, 'paid' => $paid, 'currency' => $currency,
            ]);

            return;
        }

        $order->update([
            // Lowercase, matching every other writer of this column and the
            // values the admin panel offers.
            'status' => 'completed',
            'paypal_transaction_id' => $paypalTransactionId,
        ]);

        // Same grant as the inline capture path — a payment that lands by
        // webhook is still a purchase.
        if ($order->user_id) {
            try {
                app(AchievementService::class)->check($order->user, ['orders_count']);
            } catch (\Throwable) {
            }
        }

        Log::info('Payment completed via webhook', ['order_id' => $orderId]);
    }

    private function handlePaymentRefunded(array $resource): void
    {
        $paypalTransactionId = $resource['sale_id'] ?? null;

        $order = Order::where('paypal_transaction_id', $paypalTransactionId)->first();
        if (! $order) {
            Log::error('Order not found for refund', ['transaction_id' => $paypalTransactionId]);

            return;
        }

        $order->update(['status' => 'refunded']);
        Log::info('Payment refunded via webhook', ['order_id' => $order->id]);
    }
}
